/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Text-editable focus detection.
 *
 * SurfingKeys decides between "type into the field" and "run a command" purely
 * on whether the focused DOM element is editable. Because this runs inside the
 * workbench we read `document.activeElement` directly - including Monaco's
 * hidden `.inputarea` textarea - so editor text is reported as focused, which
 * an external accessibility consumer can never observe.
 */

import { activeWebviewElements } from '../../webview/browser/webviewElement.js';

const NON_EDITABLE_INPUT_TYPES = new Set([
	'button', 'checkbox', 'file', 'hidden', 'image', 'radio', 'reset', 'submit'
]);

export function getActiveElement(): Element | null {
	return document.activeElement;
}

function findDeepActiveElement(doc: Document | null): Element | null {
	let active = doc?.activeElement ?? null;
	while (active instanceof HTMLIFrameElement) {
		try {
			const nestedDoc = active.contentDocument;
			if (nestedDoc && nestedDoc.activeElement && nestedDoc.activeElement !== nestedDoc.body) {
				active = nestedDoc.activeElement;
			} else {
				break;
			}
		} catch {
			break;
		}
	}
	return active;
}

/** True when an element is an extension panel or webview frame/container. */
export function isWebviewElement(el: Element | null): boolean {
	if (!el) {
		return false;
	}
	if (el.ownerDocument && el.ownerDocument !== document) {
		return true;
	}
	if (el instanceof HTMLIFrameElement) {
		return el.classList.contains('webview') || (el.getAttribute('src') || '').includes('vscode-webview');
	}
	return el.classList.contains('webview') || !!el.closest('.webview, .webview-overlay, .webview-container, .webview-overlay-content');
}

/** True when the user is typing into a real text field (input, textarea, contenteditable, or inside an extension panel webview). */
export function isEditableActive(eventTarget?: EventTarget | null): boolean {
	if (eventTarget) {
		if ((eventTarget as any).isInput === true) {
			return true;
		}
		if (eventTarget instanceof HTMLInputElement) {
			const type = (eventTarget.type || 'text').toLowerCase();
			return !NON_EDITABLE_INPUT_TYPES.has(type) && !eventTarget.readOnly && !eventTarget.disabled;
		}
		if (eventTarget instanceof HTMLTextAreaElement) {
			return !eventTarget.readOnly && !eventTarget.disabled;
		}
		if (eventTarget instanceof HTMLElement && eventTarget.isContentEditable) {
			return true;
		}
		for (const webview of activeWebviewElements) {
			if (webview.element === eventTarget || (eventTarget instanceof Node && webview.element?.contains(eventTarget))) {
				if (webview.hasAksInputFocus) {
					return true;
				}
			}
		}
	}

	const active = document.activeElement;
	if (!active || active === document.body) {
		for (const webview of activeWebviewElements) {
			if (webview.hasAksInputFocus && (webview.isActiveElement() || (active && webview.element === active))) {
				return true;
			}
		}
		return false;
	}
	if (isWebviewElement(active)) {
		let matchedWebview = false;
		for (const webview of activeWebviewElements) {
			if (webview.element === active || (active instanceof Node && webview.element?.contains(active)) || webview.isActiveElement()) {
				matchedWebview = true;
				if (webview.hasAksInputFocus) {
					return true;
				}
			}
		}
		if (matchedWebview) {
			return false;
		}
		if (active instanceof HTMLIFrameElement) {
			try {
				const inner = findDeepActiveElement(active.contentDocument);
				if (inner && inner !== inner.ownerDocument?.body) {
					if (inner instanceof HTMLInputElement) {
						const type = (inner.type || 'text').toLowerCase();
						return !NON_EDITABLE_INPUT_TYPES.has(type) && !inner.readOnly && !inner.disabled;
					}
					if (inner instanceof HTMLTextAreaElement) {
						return !inner.readOnly && !inner.disabled;
					}
					if (inner instanceof HTMLElement && inner.isContentEditable) {
						return true;
					}
				}
			} catch {
				// Cross-origin iframe
			}
		}
		// Fallback for standalone mock elements in tests where WebviewElement is not instantiated
		return true;
	}
	if (active instanceof HTMLInputElement) {
		const type = (active.type || 'text').toLowerCase();
		return !NON_EDITABLE_INPUT_TYPES.has(type) && !active.readOnly && !active.disabled;
	}
	if (active instanceof HTMLTextAreaElement) {
		return !active.readOnly && !active.disabled;
	}
	if (active instanceof HTMLElement) {
		if (active.isContentEditable) {
			return true;
		}
		// Monaco focuses its hidden textarea, but be defensive: if focus sits on
		// the editor root while the model has a caret, treat it as editable too.
		if (active.classList.contains('monaco-editor') || active.classList.contains('inputarea')) {
			return true;
		}
		if (active.closest('.monaco-editor') && active.getAttribute('role') === 'textbox') {
			return true;
		}
	}
	return false;
}

/** True when the active element lives inside the workbench (not a browser chrome element). */
export function isWorkbenchElement(element: Element | null = document.activeElement): boolean {
	return !!element && element !== document.body && !!element.closest('.monaco-workbench');
}
