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

import { activeWebviewElements } from '../../webview/browser/webviewElement.js';

export type HintAction = 'click' | 'focus' | 'open-to-side';

export interface HintTarget {
	element: HTMLElement;
	label: string;
	rect: DOMRect;
	action: HintAction;
	name: string;
	customActivate?: () => void;
}

// Anything a user might want to activate. Keep this tight enough that plain text
// in the editor does not produce a chip on every token.
const SELECTOR = [
	'a[href]',
	'button:not(.hidden)',
	'input:not([type="hidden"])',
	'textarea:not([aria-hidden="true"])',
	'select',
	'iframe.webview',
	'.webview',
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
	'[aria-haspopup]:not([aria-haspopup="false"])',
	'[aria-expanded]',
	'[onclick]',
	'[data-command]',
	'.menubar-menu-button',
	'.monaco-dropdown',
	'.dropdown-label',
	'.monaco-dropdown-button',
	'.monaco-select-box',
	'.monaco-submenu-item',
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

export const OVERLAY_CONTAINER_SELECTOR = [
	'.context-view',
	'.quick-input-widget',
	'.menubar-menu-items-holder',
	'.monaco-select-box-dropdown-container',
	'.action-widget',
	'.suggest-widget',
	'.monaco-menu',
	'[role="menu"]'
].join(',');

/**
 * Returns an element's bounding rect translated to the main window's viewport coordinates,
 * taking into account any nested iframes / extension panel frames.
 */
export function getElementBoundingRect(element: HTMLElement): DOMRect {
	const raw = element.getBoundingClientRect();
	let left = raw.left;
	let top = raw.top;
	let currentWin = element.ownerDocument?.defaultView;

	while (currentWin && currentWin !== window) {
		try {
			const frameEl = currentWin.frameElement;
			if (!frameEl) {
				break;
			}
			const frameRect = frameEl.getBoundingClientRect();
			left += frameRect.left;
			top += frameRect.top;
			currentWin = frameEl.ownerDocument?.defaultView;
		} catch {
			break;
		}
	}

	if (typeof DOMRect === 'function') {
		return new DOMRect(left, top, raw.width, raw.height);
	}
	return {
		left,
		top,
		right: left + raw.width,
		bottom: top + raw.height,
		width: raw.width,
		height: raw.height,
		x: left,
		y: top,
		toJSON: () => ({})
	} as DOMRect;
}

export function getQueryScopes(root: ParentNode = document): ParentNode[] {
	const scopes: ParentNode[] = [root];
	const visited = new Set<ParentNode>([root]);
	const queue: ParentNode[] = [root];

	while (queue.length > 0) {
		const current = queue.shift()!;
		if (current instanceof Document || current instanceof HTMLElement || current instanceof ShadowRoot) {
			for (const host of current.querySelectorAll<HTMLElement>('.shadow-root-host')) {
				if (host.shadowRoot && !visited.has(host.shadowRoot)) {
					visited.add(host.shadowRoot);
					scopes.push(host.shadowRoot);
					queue.push(host.shadowRoot);
				}
			}
			for (const iframe of current.querySelectorAll<HTMLIFrameElement>('iframe')) {
				try {
					const doc = iframe.contentDocument;
					if (doc && !visited.has(doc)) {
						visited.add(doc);
						scopes.push(doc);
						queue.push(doc);
					}
				} catch {
					// Cross-origin iframe
				}
			}
		}
	}
	return scopes;
}

/**
 * True when the element is actually rendered: it has client rects, sits in the
 * viewport, and no scrollable ancestor clips it away. Menus and other overlays
 * are handled by scoping collection to them (see collectTargets), so no
 * fragile hit-testing is needed here.
 */
export function isOnScreen(element: HTMLElement): boolean {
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
	const rect = getElementBoundingRect(element);
	if (rect.width < 2 || rect.height < 2) {
		return false;
	}
	const vw = window.innerWidth || 0, vh = window.innerHeight || 0;
	if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= vw || rect.top >= vh) {
		return false;
	}
	if (style.position === 'fixed') {
		return true;
	}
	// Clipped away by a scrolling/hidden ancestor?
	let left = rect.left, top = rect.top, right = rect.right, bottom = rect.bottom;
	let current: HTMLElement | null = element.parentElement;
	while (current) {
		const cs = getComputedStyle(current);
		if (cs.display === 'none') {
			return false;
		}

		// Don't clip against zero-sized shadow-root host
		const isShadowHost = current.classList.contains('shadow-root-host');
		if (!isShadowHost && cs.overflow !== 'visible' && cs.overflowX !== 'visible' && cs.overflowY !== 'visible') {
			const ar = getElementBoundingRect(current);
			left = Math.max(left, ar.left);
			top = Math.max(top, ar.top);
			right = Math.min(right, ar.right);
			bottom = Math.min(bottom, ar.bottom);
			if (right - left < 1 || bottom - top < 1) {
				return false;
			}
		}

		// If current matches an overlay container or has fixed position,
		// it breaks out of parent scroll/clipping contexts (e.g. titlebar, editor scroll).
		if (cs.position === 'fixed' || current.matches(OVERLAY_CONTAINER_SELECTOR)) {
			break;
		}

		if (current.parentElement) {
			current = current.parentElement;
		} else {
			const rootNode = current.getRootNode?.();
			if (rootNode instanceof ShadowRoot && rootNode.host instanceof HTMLElement) {
				current = rootNode.host;
			} else {
				const win = current.ownerDocument?.defaultView;
				if (win && win !== window && win.frameElement instanceof HTMLElement) {
					current = win.frameElement;
				} else {
					current = null;
				}
			}
		}
	}
	return true;
}

function isVisible(element: HTMLElement): boolean {
	return isOnScreen(element);
}

/** Visible popup layers: dropdown menus, submenus, command palette. */
export function overlayRoots(): HTMLElement[] {
	const candidates: HTMLElement[] = [];
	const scopes = getQueryScopes(document);
	const vw = window.innerWidth || 0, vh = window.innerHeight || 0;

	for (const scope of scopes) {
		for (const el of scope.querySelectorAll<HTMLElement>(OVERLAY_CONTAINER_SELECTOR)) {
			if (el.getClientRects().length === 0) {
				continue;
			}
			const r = el.getBoundingClientRect();
			if (r.width < 2 || r.height < 2) {
				continue;
			}
			if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) {
				continue;
			}
			const cs = getComputedStyle(el);
			if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') {
				continue;
			}
			candidates.push(el);
		}
	}

	return candidates.filter(r => !candidates.some(other => other !== r && other.contains(r)));
}

function pickAction(element: HTMLElement): HintAction {
	if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ||
		element.isContentEditable || element instanceof HTMLIFrameElement) {
		return 'focus';
	}
	return 'click';
}

export function isPopupTrigger(element: HTMLElement): boolean {
	if (element instanceof HTMLSelectElement) {
		return true;
	}
	const popupAncestor = element.closest<HTMLElement>(
		'[aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded], .menubar-menu-button, .monaco-dropdown, .monaco-dropdown-button, .dropdown-label, .select-container, .monaco-submenu-item'
	);
	return popupAncestor !== null;
}

function describe(element: HTMLElement): string {
	if (element instanceof HTMLIFrameElement) {
		return (element.getAttribute('title') || element.getAttribute('name') || 'Webview Panel').slice(0, 60);
	}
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
	const scopes: ParentNode[] = popups.length > 0 ? popups : getQueryScopes(root);
	const found = new Map<HTMLElement, HintTarget>();
	const nodes: HTMLElement[] = [];
	for (const scope of scopes) {
		nodes.push(...scope.querySelectorAll<HTMLElement>(SELECTOR));
		if (scope !== root && (scope as HTMLElement).matches?.(SELECTOR)) {
			nodes.push(scope as HTMLElement);
		}
	}
	for (const element of nodes) {
		if (found.has(element) || !isVisible(element)) {
			continue;
		}
		const rect = getElementBoundingRect(element);
		const action = pickAction(element);
		found.set(element, { element, label: '', rect, action, name: describe(element) });
	}
	// If an iframe has interactive elements collected within its contentDocument,
	// remove the outer iframe itself so the inner elements are targeted cleanly.
	for (const [el] of found) {
		if (el instanceof HTMLIFrameElement) {
			try {
				const doc = el.contentDocument;
				if (doc && [...found.keys()].some(other => other !== el && other.ownerDocument === doc)) {
					found.delete(el);
				}
			} catch {
				// Cross-origin
			}
		}
	}
	// Deduplicate children inside action rows/buttons
	for (const target of [...found.values()]) {
		const parent = target.element.parentElement;
		if (!parent) {
			continue;
		}
		const ancestor = parent.closest<HTMLElement>(SELECTOR);
		if (ancestor && found.has(ancestor)) {
			// If ancestor is a menu item or option row, the row is the exclusive interactive target
			if (ancestor.matches('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], .action-menu-item')) {
				found.delete(target.element);
				continue;
			}
			// If target is inside a button or link and target is not itself an independent button/link
			if (ancestor.matches('button, [role="button"], a[href], [role="link"], select') &&
				!target.element.matches('button, [role="button"], a[href], [role="link"]')) {
				found.delete(target.element);
				continue;
			}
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
	// Collect interactive elements from inside active webview panels (e.g. Kilo Code)
	for (const webview of activeWebviewElements) {
		const webviewTargets = webview.getAksTargets();
		if (webviewTargets.length > 0 && webview.element) {
			const idx = list.findIndex(t => t.element === webview.element);
			if (idx !== -1) {
				list.splice(idx, 1);
			}
		}
		for (const wt of webviewTargets) {
			list.push({
				element: webview.element as HTMLElement,
				label: '',
				rect: wt.rect,
				action: wt.action,
				name: wt.name,
				customActivate: wt.activate
			});
		}
	}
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
export function chipOrigin(rect: DOMRect, fontSize: number): { x: number; y: number } {
	if (rect.height < fontSize * 3) {
		return { x: rect.left, y: rect.top + rect.height / 2 };
	}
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
export const CHIP_FONT_MAX = 10;
export const CHIP_FONT_MIN = 6;

export function chipFontSize(rect: DOMRect): number {
	const basis = Math.min(rect.height, rect.width);
	const scaled = Math.round(basis * 0.35);
	return Math.max(CHIP_FONT_MIN, Math.min(CHIP_FONT_MAX, scaled));
}

/** Trigger the target with a real DOM event so VS Code behaves as if clicked. */
export function activate(target: HintTarget): void {
	if (target.customActivate) {
		target.customActivate();
		return;
	}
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
	const targetWindow = element.ownerDocument?.defaultView || window;
	const options = { bubbles: true, cancelable: true, view: targetWindow };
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
	if (element instanceof HTMLSelectElement && typeof (element as any).showPicker === 'function') {
		try {
			(element as any).showPicker();
		} catch {
			// Ignored if showPicker is not allowed or handled by custom select
		}
	}
}
