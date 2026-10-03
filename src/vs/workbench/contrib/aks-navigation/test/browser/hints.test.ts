/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { isPopupTrigger, chipOrigin, chipFontSize, CHIP_FONT_MAX, CHIP_FONT_MIN, activate, overlayRoots, collectTargets, isOnScreen, getElementBoundingRect } from '../../browser/hints.js';
import { isWebviewElement, isEditableActive } from '../../browser/focus.js';
import { activeWebviewElements } from '../../../webview/browser/webviewElement.js';
import { toDisposable } from '../../../../../base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';

suite('aks-navigation Hints & Dropdown Detection', () => {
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

	test('chipOrigin centers in the dead center of the element bounding box', () => {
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
		const rowOrigin = chipOrigin(rowRect);
		assert.strictEqual(rowOrigin.x, 200); // 100 + 200 / 2
		assert.strictEqual(rowOrigin.y, 212); // 200 + 24 / 2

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
		const boxOrigin = chipOrigin(boxRect);
		assert.strictEqual(boxOrigin.x, 100); // 50 + 100 / 2
		assert.strictEqual(boxOrigin.y, 80); // 50 + 60 / 2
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

	test('isWebviewElement identifies webview iframes and containers', () => {
		const iframe = document.createElement('iframe');
		iframe.className = 'webview';
		assert.strictEqual(isWebviewElement(iframe), true);

		const vscodeIframe = document.createElement('iframe');
		vscodeIframe.setAttribute('src', 'vscode-webview://1234/index.html');
		assert.strictEqual(isWebviewElement(vscodeIframe), true);

		const container = document.createElement('div');
		container.className = 'webview-container';
		const child = document.createElement('div');
		container.appendChild(child);
		assert.strictEqual(isWebviewElement(child), true);

		const normalDiv = document.createElement('div');
		assert.strictEqual(isWebviewElement(normalDiv), false);
	});

	test('isEditableActive detects focus in webviews and editable inputs', () => {
		const iframe = document.createElement('iframe');
		iframe.className = 'webview';
		document.body.appendChild(iframe);
		disposables.add(toDisposable(() => iframe.remove()));

		iframe.focus();
		assert.strictEqual(isEditableActive(), true, 'Focus in webview frame must be recognized as editable input surface');

		// eventTarget with isInput: true
		assert.strictEqual(isEditableActive({ isInput: true } as unknown as EventTarget), true);

		// HTMLInputElement
		const input = document.createElement('input');
		assert.strictEqual(isEditableActive(input), true);

		// HTMLTextAreaElement
		const textarea = document.createElement('textarea');
		assert.strictEqual(isEditableActive(textarea), true);
	});

	test('getElementBoundingRect translates iframe nested coordinates', () => {
		const normalEl = document.createElement('button');
		document.body.appendChild(normalEl);
		disposables.add(toDisposable(() => normalEl.remove()));

		const normalRect: DOMRect = {
			left: 100, top: 150, right: 200, bottom: 190, width: 100, height: 40, x: 100, y: 150, toJSON: () => ({})
		};
		normalEl.getBoundingClientRect = () => normalRect;
		const translatedNormal = getElementBoundingRect(normalEl);
		assert.strictEqual(translatedNormal.left, 100);
		assert.strictEqual(translatedNormal.top, 150);

		// Now simulate nested iframe
		const mockFrame = document.createElement('iframe');
		const frameRect: DOMRect = {
			left: 300, top: 200, right: 700, bottom: 600, width: 400, height: 400, x: 300, y: 200, toJSON: () => ({})
		};
		mockFrame.getBoundingClientRect = () => frameRect;

		const innerEl = document.createElement('button');
		const innerRect: DOMRect = {
			left: 50, top: 80, right: 150, bottom: 120, width: 100, height: 40, x: 50, y: 80, toJSON: () => ({})
		};
		innerEl.getBoundingClientRect = () => innerRect;

		// Mock ownerDocument.defaultView and frameElement
		const mockWin = {
			frameElement: mockFrame,
			get defaultView() { return this; }
		} as unknown as Window;
		const mockDoc = {
			defaultView: mockWin
		} as unknown as Document;
		Object.defineProperty(innerEl, 'ownerDocument', { value: mockDoc });

		const translatedNested = getElementBoundingRect(innerEl);
		assert.strictEqual(translatedNested.left, 350, 'Must offset inner left by frame left (50 + 300)');
		assert.strictEqual(translatedNested.top, 280, 'Must offset inner top by frame top (80 + 200)');
		assert.strictEqual(translatedNested.width, 100);
		assert.strictEqual(translatedNested.height, 40);
	});

	test('collectTargets collects textarea elements and webviews', () => {
		const testContainer = document.createElement('div');
		const mockContainerRect: DOMRect = {
			left: 0, top: 0, right: 1000, bottom: 800, width: 1000, height: 800, x: 0, y: 0, toJSON: () => ({})
		};
		testContainer.getBoundingClientRect = () => mockContainerRect;
		testContainer.getClientRects = () => [mockContainerRect] as unknown as DOMRectList;

		const textarea = document.createElement('textarea');
		const mockTextareaRect: DOMRect = {
			left: 50, top: 50, right: 250, bottom: 150, width: 200, height: 100, x: 50, y: 50, toJSON: () => ({})
		};
		textarea.getBoundingClientRect = () => mockTextareaRect;
		textarea.getClientRects = () => [mockTextareaRect] as unknown as DOMRectList;
		testContainer.appendChild(textarea);

		const webviewIframe = document.createElement('iframe');
		webviewIframe.className = 'webview';
		const mockIframeRect: DOMRect = {
			left: 300, top: 50, right: 600, bottom: 500, width: 300, height: 450, x: 300, y: 50, toJSON: () => ({})
		};
		webviewIframe.getBoundingClientRect = () => mockIframeRect;
		webviewIframe.getClientRects = () => [mockIframeRect] as unknown as DOMRectList;
		testContainer.appendChild(webviewIframe);

		document.body.appendChild(testContainer);
		disposables.add(toDisposable(() => testContainer.remove()));

		const targets = collectTargets(testContainer);
		const targetElements = targets.map(t => t.element);
		assert.ok(targetElements.includes(textarea), 'Textarea (chat input) must be collected');
		assert.ok(targetElements.includes(webviewIframe), 'Webview iframe must be collected as hint target');
	});

	test('chipFontSize generates compact labels sized proportionally', () => {
		const largeIconRect = { width: 48, height: 48, left: 0, top: 0, right: 48, bottom: 48, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
		assert.strictEqual(CHIP_FONT_MAX, 10);
		assert.strictEqual(CHIP_FONT_MIN, 6);
		assert.strictEqual(chipFontSize(largeIconRect), 10);

		const smallIconRect = { width: 16, height: 16, left: 0, top: 0, right: 16, bottom: 16, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
		assert.strictEqual(chipFontSize(smallIconRect), 6);
	});

	test('collectTargets collects inner webview elements and triggers customActivate', () => {
		let activated = false;
		const mockWebview: any = {
			element: document.createElement('iframe'),
			getAksTargets: () => [{
				id: 'aks_1',
				rect: { left: 350, top: 100, right: 450, bottom: 130, width: 100, height: 30, x: 350, y: 100, toJSON: () => ({}) } as DOMRect,
				action: 'click',
				name: 'New Task',
				activate: () => { activated = true; }
			}],
			scrollAksWebview: () => {},
			requestAksTargets: () => {},
			hasAksInputFocus: false
		};
		mockWebview.element.className = 'webview';
		activeWebviewElements.add(mockWebview);
		disposables.add(toDisposable(() => activeWebviewElements.delete(mockWebview)));

		const targets = collectTargets();
		const webviewTarget = targets.find(t => t.name === 'New Task');
		assert.ok(webviewTarget, 'Target inside webview must be collected');
		assert.strictEqual(webviewTarget?.rect.left, 350);
		assert.strictEqual(webviewTarget?.rect.top, 100);

		activate(webviewTarget!);
		assert.strictEqual(activated, true, 'Custom activation must be invoked for webview targets');
	});
});
