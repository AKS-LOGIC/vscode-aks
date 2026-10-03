/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** Key routing while a chip (hints) or search overlay is active. */

import { HintOverlay } from './overlay.js';
import { HintTarget, activate, isPopupTrigger, overlayRoots } from './hints.js';
import { isEditableActive } from './focus.js';
import { Mode } from './controller.js';

export interface HintsState {
	mode: Mode;
	typedLabel: string;
	hints: HintOverlay;
	flash(text: string): void;
	rerenderHints?(): void;
}

export interface SearchState {
	mode: Mode;
	searchBuffer: string;
	flash(text: string): void;
	executeCommand(id: string): void;
}

function leaveOverlay(state: { mode: Mode }): void {
	state.mode = isEditableActive() ? 'insert' : 'normal';
}

function activateTarget(state: HintsState, target: HintTarget): void {
	const beforePopups = overlayRoots().length;
	const isTrigger = isPopupTrigger(target.element);

	activate(target);

	const afterPopups = overlayRoots().length;
	if (isTrigger || afterPopups > beforePopups) {
		// Dropdown / popup overlay opened: stay in hints mode so newly opened items get chips
		state.typedLabel = '';
		if (afterPopups > 0) {
			state.rerenderHints?.();
		}
		setTimeout(() => {
			if (state.mode === 'hints') {
				state.rerenderHints?.();
			}
		}, 60);
	} else {
		state.hints.hide();
		state.typedLabel = '';
		leaveOverlay(state);
	}
}

/** Returns true when the key was consumed. */
export function handleHintsKey(state: HintsState, event: KeyboardEvent): boolean {
	if (event.key === 'Escape') {
		event.preventDefault();
		state.hints.hide();
		state.typedLabel = '';
		leaveOverlay(state);
		return true;
	}
	if (event.key === 'Enter') {
		event.preventDefault();
		const visible = state.hints.visible();
		if (visible.length === 1) {
			const target = visible[0];
			activateTarget(state, target);
		}
		return true;
	}
	if (event.key === 'Backspace') {
		event.preventDefault();
		state.typedLabel = state.typedLabel.slice(0, -1);
		state.hints.type(state.typedLabel);
		return true;
	}
	if (event.key.length === 1 && /[a-zA-Z0-9]/.test(event.key)) {
		event.preventDefault();
		event.stopPropagation();
		state.typedLabel += event.key.toLowerCase();
		const { complete, remaining } = state.hints.type(state.typedLabel);
		if (complete && remaining <= 1) {
			activateTarget(state, complete);
		} else if (remaining === 0) {
			state.flash('No match');
			state.typedLabel = '';
			state.hints.type('');
		}
		return true;
	}
	return false;
}

/** Returns true when the key was consumed. */
export function handleSearchKey(state: SearchState, event: KeyboardEvent): boolean {
	if (event.key === 'Escape') {
		event.preventDefault();
		state.searchBuffer = '';
		leaveOverlay(state);
		state.flash('Search cancelled');
		return true;
	}
	if (event.key === 'Enter') {
		event.preventDefault();
		const query = state.searchBuffer;
		state.searchBuffer = '';
		leaveOverlay(state);
		state.executeCommand('actions.find');
		state.flash(`find: ${query}`);
		return true;
	}
	if (event.key === 'Backspace') {
		event.preventDefault();
		state.searchBuffer = state.searchBuffer.slice(0, -1);
		state.flash(`/${state.searchBuffer}`);
		return true;
	}
	if (event.key.length === 1) {
		event.preventDefault();
		event.stopPropagation();
		state.searchBuffer += event.key;
		state.flash(`/${state.searchBuffer}`);
		return true;
	}
	return false;
}
