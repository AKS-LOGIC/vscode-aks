/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Full-DOM hint targets and chip overlay.
 *
 * Because we run in the workbench renderer we can query every interactive node
 * in the document - Settings widgets, extension action buttons, list/tree rows,
 * editor tabs, breadcrumb items, links inside webviews' host frames - and click
 * them with real DOM events. This is what an out-of-process accessibility walk
 * can never provide.
 */

export type HintAction = 'click' | 'focus' | 'open-to-side';

export interface HintTarget {
	element: HTMLElement;
	label: string;
	rect: DOMRect;
	action: HintAction;
	name: string;
}

// Anything a user might want to activate. Keep this tight enough that plain text
// in the editor does not produce a chip on every token.
const SELECTOR = [
	'a[href]',
	'button:not(.hidden)',
	'input:not([type="hidden"])',
	'select',
	'[role="button"]',
	'[role="link"]',
	'[role="menuitem"]',
	'[role="menuitemcheckbox"]',
	'[role="menuitemradio"]',
	'[role="tab"]:not([aria-hidden="true"])',
	'[role="checkbox"]',
	'[role="switch"]',
	'[role="option"]',
	'[role="treeitem"]',
	'[role="combobox"]',
	'[role="separator"][tabindex]',
	'[role="listitem"][tabindex]',
	'[onclick]',
	'[data-command]',
	'.action-label',
	'.action-menu-item',
	'.monaco-list-row',
	'.monaco-button',
	'.tab',
	'.monaco-breadcrumb-item',
	'.monaco-icon-label',
	'.setting-item-contents .setting-modifiers-widget',
	'.setting-item-contents .setting-item-title',
	'.extensions-list-item',
	'.extension-action',
	'[title]:not([title=""])'
].join(',');

function isVisible(element: HTMLElement): boolean {
	if (element.closest('[data-aks-overlay]')) {
		return false;
	}
	const style = getComputedStyle(element);
	if (style.visibility === 'hidden' || style.display === 'none' || style.opacity === '0') {
		return false;
	}
	if (element.getAttribute('aria-hidden') === 'true') {
		return false;
	}
	const rect = element.getBoundingClientRect();
	return rect.width >= 2 && rect.height >= 2 &&
		rect.bottom > 0 && rect.right > 0 &&
		rect.top < (window.innerHeight || 0) &&
		rect.left < (window.innerWidth || 0);
}

function pickAction(element: HTMLElement): HintAction {
	if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ||
		element instanceof HTMLSelectElement || element.isContentEditable) {
		return 'focus';
	}
	return 'click';
}

function describe(element: HTMLElement): string {
	return (element.getAttribute('aria-label') ||
		(element.textContent || '').trim() ||
		element.getAttribute('title') || element.tagName).slice(0, 60);
}

/** Collect every visible hintable element in the current viewport. */
export function collectTargets(root: ParentNode = document): HintTarget[] {
	const found = new Map<HTMLElement, HintTarget>();
	const nodes = root.querySelectorAll<HTMLElement>(SELECTOR);
	for (const element of nodes) {
		if (found.has(element) || !isVisible(element)) {
			continue;
		}
		const rect = element.getBoundingClientRect();
		const action = pickAction(element);
		found.set(element, { element, label: '', rect, action, name: describe(element) });
	}
	// Rows split across the viewport should only chip once, so collapse parent /
	// child duplicates that share an action target.
	for (const target of [...found.values()]) {
		const parent = target.element.parentElement;
		if (!parent) {
			continue;
		}
		const ancestor = parent.closest<HTMLElement>(SELECTOR);
		if (ancestor && found.has(ancestor)) {
			const a = found.get(ancestor)!;
			const tr = target.rect;
			const ar = a.rect;
			const inside = tr.left >= ar.left - 1 && tr.right <= ar.right + 1 &&
				tr.top >= ar.top - 1 && tr.bottom <= ar.bottom + 1;
			const sameArea = Math.abs(tr.width * tr.height - ar.width * ar.height) /
				Math.max(1, ar.width * ar.height) < 0.2;
			if (inside && Math.abs((tr.width * tr.height) - (ar.width * ar.height)) < 24 && sameArea) {
				found.delete(target.element);
			}
		}
	}
	const list = [...found.values()];
	list.sort((a, b) => (a.rect.top + a.rect.left * 0.0001) - (b.rect.top + b.rect.left * 0.0001));
	return list;
}

/** How a chip sits on its element. SurfingKeys places it inside the top-left corner. */
export function chipOrigin(rect: DOMRect): { x: number; y: number } {
	return { x: rect.left, y: rect.top };
}

/** Trigger the target with a real DOM event so VS Code behaves as if clicked. */
export function activate(target: HintTarget): void {
	const { element } = target;
	if (target.action === 'focus') {
		element.focus({ preventScroll: false });
		if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
			const len = element.value.length;
			element.setSelectionRange(len, len);
		}
		return;
	}
	element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	const options = { bubbles: true, cancelable: true, view: window };
	element.dispatchEvent(new MouseEvent('mousedown', { ...options, button: 0 }));
	element.dispatchEvent(new MouseEvent('mouseup', { ...options, button: 0 }));
	element.dispatchEvent(new MouseEvent('click', { ...options, button: 0 }));
	if (element.tabIndex >= 0) {
		element.focus({ preventScroll: true });
	}
}
