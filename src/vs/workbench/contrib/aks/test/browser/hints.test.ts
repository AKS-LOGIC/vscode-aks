/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { isPopupTrigger, chipOrigin, overlayRoots, collectTargets, isOnScreen } from '../../browser/hints.js';
import { toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';

suite('AKS Hints & Dropdown Detection', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	test('isPopupTrigger correctly identifies dropdown and popup triggers', () => {
		const select = document.createElement('select');
		assert.strictEqual(isPopupTrigger(select), true);

		const popupBtn = document.createElement('button');
		popupBtn.setAttribute('aria-haspopup', 'true');
		assert.strictEqual(isPopupTrigger(popupBtn), true);

		const popupChild = document.createElement('span');
		popupBtn.appendChild(popupChild);
		assert.strictEqual(isPopupTrigger(popupChild), true);

		const menubarBtn = document.createElement('div');
		menubarBtn.className = 'menubar-menu-button';
		assert.strictEqual(isPopupTrigger(menubarBtn), true);

		const dropdown = document.createElement('div');
		dropdown.className = 'monaco-dropdown';
		assert.strictEqual(isPopupTrigger(dropdown), true);

		const normalBtn = document.createElement('button');
		assert.strictEqual(isPopupTrigger(normalBtn), false);

		const falsePopupBtn = document.createElement('button');
		falsePopupBtn.setAttribute('aria-haspopup', 'false');
		assert.strictEqual(isPopupTrigger(falsePopupBtn), false);
	});

	test('chipOrigin vertically centers thin rows and bottom-anchors tall boxes', () => {
		const fontSize = 10;

		// Thin row (height 24 < fontSize * 3 = 30)
		const rowRect = {
			left: 100,
			top: 200,
			right: 300,
			bottom: 224,
			width: 200,
			height: 24,
			x: 100,
			y: 200,
			toJSON: () => ({})
		} as DOMRect;
		const rowOrigin = chipOrigin(rowRect, fontSize);
		assert.strictEqual(rowOrigin.x, 100);
		assert.strictEqual(rowOrigin.y, 212); // 200 + 24 / 2

		// Tall box (height 60 >= fontSize * 3 = 30)
		const boxRect = {
			left: 50,
			top: 50,
			right: 150,
			bottom: 110,
			width: 100,
			height: 60,
			x: 50,
			y: 50,
			toJSON: () => ({})
		} as DOMRect;
		const boxOrigin = chipOrigin(boxRect, fontSize);
		assert.strictEqual(boxOrigin.x, 50);
		assert.strictEqual(boxOrigin.y, 110); // bottom vertex
	});

	test('overlayRoots discovers popups and deduplicates nested containers', () => {
		const container = document.createElement('div');
		container.style.position = 'fixed';
		container.style.left = '10px';
		container.style.top = '10px';
		container.style.width = '200px';
		container.style.height = '300px';
		container.className = 'menubar-menu-items-holder';

		const innerMenu = document.createElement('div');
		innerMenu.className = 'monaco-menu';
		innerMenu.style.width = '200px';
		innerMenu.style.height = '300px';
		container.appendChild(innerMenu);

		document.body.appendChild(container);
		disposables.add(toDisposable(() => container.remove()));

		// Mock getClientRects and getBoundingClientRect for jsdom / test environment
		const mockRect: DOMRect = {
			left: 10,
			top: 10,
			right: 210,
			bottom: 310,
			width: 200,
			height: 300,
			x: 10,
			y: 10,
			toJSON: () => ({})
		};
		container.getBoundingClientRect = () => mockRect;
		container.getClientRects = () => [mockRect] as unknown as DOMRectList;
		innerMenu.getBoundingClientRect = () => mockRect;
		innerMenu.getClientRects = () => [mockRect] as unknown as DOMRectList;

		const roots = overlayRoots();
		assert.ok(roots.includes(container), 'Should find the top-level menubar-menu-items-holder');
		assert.ok(!roots.includes(innerMenu), 'Should deduplicate inner monaco-menu container');
	});

	test('overlayRoots discovers popups inside open shadow roots', () => {
		const host = document.createElement('div');
		host.className = 'shadow-root-host';
		const shadow = host.attachShadow({ mode: 'open' });

		const contextView = document.createElement('div');
		contextView.className = 'context-view';
		shadow.appendChild(contextView);

		document.body.appendChild(host);
		disposables.add(toDisposable(() => host.remove()));

		const mockRect: DOMRect = {
			left: 10,
			top: 10,
			right: 150,
			bottom: 200,
			width: 140,
			height: 190,
			x: 10,
			y: 10,
			toJSON: () => ({})
		};
		contextView.getBoundingClientRect = () => mockRect;
		contextView.getClientRects = () => [mockRect] as unknown as DOMRectList;

		const roots = overlayRoots();
		assert.ok(roots.includes(contextView), 'Should find context-view inside open shadow root');
	});

	test('collectTargets deduplicates child labels inside menu items', () => {
		const testContainer = document.createElement('div');
		testContainer.className = 'context-view';
		const mockContainerRect: DOMRect = {
			left: 0,
			top: 0,
			right: 300,
			bottom: 400,
			width: 300,
			height: 400,
			x: 0,
			y: 0,
			toJSON: () => ({})
		};
		testContainer.getBoundingClientRect = () => mockContainerRect;
		testContainer.getClientRects = () => [mockContainerRect] as unknown as DOMRectList;

		const menuItem = document.createElement('a');
		menuItem.className = 'action-menu-item';
		menuItem.setAttribute('role', 'menuitem');
		const label = document.createElement('span');
		label.className = 'action-label';
		label.textContent = 'Save';
		menuItem.appendChild(label);
		testContainer.appendChild(menuItem);

		document.body.appendChild(testContainer);
		disposables.add(toDisposable(() => testContainer.remove()));

		const mockItemRect: DOMRect = {
			left: 10,
			top: 10,
			right: 200,
			bottom: 34,
			width: 190,
			height: 24,
			x: 10,
			y: 10,
			toJSON: () => ({})
		};
		const mockLabelRect: DOMRect = {
			left: 20,
			top: 14,
			right: 60,
			bottom: 30,
			width: 40,
			height: 16,
			x: 20,
			y: 14,
			toJSON: () => ({})
		};
		menuItem.getBoundingClientRect = () => mockItemRect;
		menuItem.getClientRects = () => [mockItemRect] as unknown as DOMRectList;
		label.getBoundingClientRect = () => mockLabelRect;
		label.getClientRects = () => [mockLabelRect] as unknown as DOMRectList;

		const targets = collectTargets(testContainer);
		const targetElements = targets.map(t => t.element);
		assert.ok(targetElements.includes(menuItem), 'Menu item row should be collected');
		assert.ok(!targetElements.includes(label), 'Child label inside menu item must not produce a duplicate chip');
	});

	test('isOnScreen does not reject dropdown items hanging below an ancestor with overflow: hidden', () => {
		// Simulates titlebar container (overflow: hidden, height 35)
		const titlebar = document.createElement('div');
		titlebar.style.overflow = 'hidden';
		titlebar.style.height = '35px';
		titlebar.style.width = '1000px';

		const titlebarRect: DOMRect = {
			left: 0,
			top: 0,
			right: 1000,
			bottom: 35,
			width: 1000,
			height: 35,
			x: 0,
			y: 0,
			toJSON: () => ({})
		};
		titlebar.getBoundingClientRect = () => titlebarRect;
		titlebar.getClientRects = () => [titlebarRect] as unknown as DOMRectList;

		// Menubar popup holder with position: fixed hanging below titlebar
		const popupHolder = document.createElement('div');
		popupHolder.className = 'menubar-menu-items-holder';
		popupHolder.style.position = 'fixed';
		popupHolder.style.top = '35px';
		popupHolder.style.left = '10px';
		popupHolder.style.width = '200px';
		popupHolder.style.height = '300px';

		const menuItem = document.createElement('a');
		menuItem.className = 'action-menu-item';
		menuItem.setAttribute('role', 'menuitem');
		menuItem.style.width = '200px';
		menuItem.style.height = '24px';

		// Menu item sits at top: 40px, bottom: 64px (completely outside titlebar's 0-35px bounds)
		const itemRect: DOMRect = {
			left: 10,
			top: 40,
			right: 210,
			bottom: 64,
			width: 200,
			height: 24,
			x: 10,
			y: 40,
			toJSON: () => ({})
		};
		menuItem.getBoundingClientRect = () => itemRect;
		menuItem.getClientRects = () => [itemRect] as unknown as DOMRectList;

		popupHolder.appendChild(menuItem);
		titlebar.appendChild(popupHolder);
		document.body.appendChild(titlebar);
		disposables.add(toDisposable(() => titlebar.remove()));

		assert.strictEqual(isOnScreen(menuItem), true, 'Dropdown item must be recognized as on screen despite parent titlebar overflow: hidden');
	});
});
