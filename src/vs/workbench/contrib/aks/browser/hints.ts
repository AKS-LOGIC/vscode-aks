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

/**
 * True when the element is actually rendered: it has client rects, sits in the
 * viewport, and no scrollable ancestor clips it away. Menus and other overlays
 * are handled by scoping collection to them (see collectTargets), so no
 * fragile hit-testing is needed here.
 */
function isOnScreen(element: HTMLElement): boolean {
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
	if (element.getClientRects().length === 0) {
		return false;
	}
	const rect = element.getBoundingClientRect();
	if (rect.width < 2 || rect.height < 2) {
		return false;
	}
	const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
	if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= vw || rect.top >= vh) {
		return false;
	}
	// Clipped away by a scrolling/hidden ancestor?
	let left = rect.left, top = rect.top, right = rect.right, bottom = rect.bottom;
	for (let a = element.parentElement; a; a = a.parentElement) {
		const cs = getComputedStyle(a);
		if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible') {
			continue;
		}
		if (cs.display === 'none') {
			return false;
		}
		const ar = a.getBoundingClientRect();
		left = Math.max(left, ar.left);
		top = Math.max(top, ar.top);
		right = Math.min(right, ar.right);
		bottom = Math.min(bottom, ar.bottom);
		if (right - left < 1 || bottom - top < 1) {
			return false;
		}
	}
	return true;
}

function isVisible(element: HTMLElement): boolean {
	return isOnScreen(element);
}

/** Visible popup layers: dropdown menus, submenus, command palette. */
export function overlayRoots(): HTMLElement[] {
	const roots: HTMLElement[] = [];
	for (const sel of ['.context-view', '.quick-input-widget', '[role="menu"]', '.monaco-menu']) {
		for (const el of document.querySelectorAll<HTMLElement>(sel)) {
			const r = el.getBoundingClientRect();
			if (r.width >= 2 && r.height >= 2 && el.getClientRects().length > 0 &&
				getComputedStyle(el).visibility !== 'hidden' && !roots.some(x => x.contains(el) || el.contains(x))) {
				roots.push(el);
			}
		}
	}
	return roots;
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
	// A popup (menu, submenu, quick pick) is its own world: label only what is
	// open on top. Background controls stay unlabeled, so nothing shows
	// through the popup, and every popup item gets a label.
	const popups = overlayRoots();
	const scopes: ParentNode[] = popups.length > 0 ? popups : [root];
	const found = new Map<HTMLElement, HintTarget>();
	const nodes: HTMLElement[] = [];
	for (const scope of scopes) {
		nodes.push(...(scope === root ? root : scope as ParentNode).querySelectorAll<HTMLElement>(SELECTOR));
		if (scope !== root && (scope as HTMLElement).matches?.(SELECTOR)) {
			nodes.push(scope as HTMLElement);
		}
	}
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

/**
 * Anchor point for a chip. The overlay translates the chip by (-50%, -50%),
 * so one quarter tucks toward the element and three hang outside it.
 *
 *  - Row-like targets (menus, list rows): left edge, vertically centered -
 *    bottom anchoring collides with the row above.
 *  - Boxes: bottom-left corner vertex (labels where content starts).
 */
export function chipOrigin(rect: DOMRect, _fontSize: number): { x: number; y: number } {
	return { x: rect.left, y: rect.bottom };
}

/**
 * Chip font size is strictly proportional to the labeled box and hard-capped.
 *
 * Success criteria (see ../../README.md):
 *  - the chip's in-box quarter covers at most 20% of the box, so at least 80%
 *    of the original control is always visible;
 *  - small boxes get genuinely small chips (~45% of the smaller side);
 *  - the chip never grows with the box past the 13px cap, so a wide button
 *    does not get a wide chip.
 */
export const CHIP_FONT_MAX = 13;
export const CHIP_FONT_MIN = 5;

export function chipFontSize(rect: DOMRect): number {
	const basis = Math.min(rect.height, rect.width);
	const scaled = Math.round(basis * 0.45);
	return Math.max(CHIP_FONT_MIN, Math.min(CHIP_FONT_MAX, scaled));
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
	// Menus open submenus on hover; fire the enter/move pair first.
	element.dispatchEvent(new MouseEvent('pointerover', options));
	element.dispatchEvent(new MouseEvent('pointerenter', { ...options, bubbles: false }));
	element.dispatchEvent(new MouseEvent('mouseover', options));
	element.dispatchEvent(new MouseEvent('mouseenter', { ...options, bubbles: false }));
	element.dispatchEvent(new MouseEvent('mousedown', { ...options, button: 0 }));
	element.dispatchEvent(new MouseEvent('mouseup', { ...options, button: 0 }));
	element.dispatchEvent(new MouseEvent('click', { ...options, button: 0 }));
	if (element.tabIndex >= 0) {
		element.focus({ preventScroll: true });
	}
}
