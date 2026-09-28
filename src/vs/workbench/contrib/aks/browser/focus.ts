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

const NON_EDITABLE_INPUT_TYPES = new Set([
	'button', 'checkbox', 'file', 'hidden', 'image', 'radio', 'reset', 'submit'
]);

export function getActiveElement(): Element | null {
	return document.activeElement;
}

/** True when the user is typing into a real text field (input, textarea, contenteditable). */
export function isEditableActive(): boolean {
	const active = document.activeElement;
	if (!active || active === document.body) {
		return false;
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
