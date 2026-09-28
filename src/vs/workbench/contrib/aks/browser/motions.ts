/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Vim-style motions for text files. Everything the built-in editor already
 * knows (word, line, file, page motion) is dispatched as a real editor command
 * so undo, wrapping and multi-cursor all stay consistent. Only `f`/`t`
 * character search is implemented here because the editor has no such motion.
 */

import { ICodeEditorService } from '../../../../editor/browser/services/codeEditorService.js';
import { Position } from '../../../../editor/common/core/position.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';

export interface EditorMotions {
	canRun(): boolean;
	/** Dispatch to the editor. Returns true when a motion ran. */
	run(key: string): boolean;
	/** `f`/`t` need one follow-up character; returns true when armed. */
	needsChar(): boolean;
	runCharFind(key: 'f' | 't' | 'F' | 'T', ch: string, repeat: boolean): boolean;
}

const COMMAND_FOR: Record<string, string> = {
	j: 'cursorDown', k: 'cursorUp', h: 'cursorLeft', l: 'cursorRight',
	w: 'cursorWordEndRight', b: 'cursorWordStartLeft', e: 'cursorWordEndRight',
	ge: 'cursorWordStartLeft',
	'0': 'cursorLineStart', '^': 'cursorLineStart', '$': 'cursorLineEnd',
	gg: 'cursorTop', G: 'cursorBottom',
	d: 'scrollPageDown', u: 'scrollPageUp',
	'ctrl+d': 'scrollPageDown', 'ctrl+u': 'scrollPageUp',
	'ctrl+f': 'cursorPageDown', 'ctrl+b': 'cursorPageUp',
	'{': 'cursorPageUp', '}': 'cursorPageDown',
	n: 'editor.action.nextMatchFindAction', N: 'editor.action.previousMatchFindAction',
	';': 'noop', ',': 'noop',
	x: 'deleteRight', X: 'deleteLeft',
	o: 'editor.action.insertLineAfter', O: 'editor.action.insertLineBefore',
	p: 'editor.action.clipboardPasteAction', yy: 'editor.action.clipboardCopyAction',
	D: 'deleteAllRight', C: 'deleteAllRight',
	A: 'cursorLineEnd',
	'g;': 'noop',
};

const FINDABLE = new Set(['f', 'F', 't', 'T']);

export class EditorMotionsImpl implements EditorMotions {
	private pendingFind: { key: 'f' | 't' | 'F' | 'T'; repeat: boolean } | null = null;
	private lastFind: { key: 'f' | 't' | 'F' | 'T'; ch: string } | null = null;

	constructor(
		@ICodeEditorService private readonly codeEditorService: ICodeEditorService,
		@ICommandService private readonly commandService: ICommandService,
	) {
	}

	canRun(): boolean {
		const editor = this.codeEditorService.getActiveCodeEditor();
		return !!editor && editor.hasModel();
	}

	needsChar(): boolean {
		return !!this.pendingFind;
	}

	armCharFind(key: 'f' | 't' | 'F' | 'T', repeat: boolean = false): void {
		this.pendingFind = { key, repeat };
	}

	runKey(key: string): boolean {
		if (this.pendingFind) {
			return false;
		}
		if (key === ';') {
			return this.repeatFind();
		}
		if (key === ',') {
			return this.repeatFind(true);
		}
		const command = COMMAND_FOR[key];
		if (!command || command === 'noop') {
			return FINDABLE.has(key) ? this.beginFind(key as 'f') : false;
		}
		if (key === 'G' || key === 'gg' || key === 'yy') {
			return this.dispatch(command);
		}
		return this.dispatch(command);
	}

	private beginFind(key: 'f' | 't' | 'F' | 'T'): boolean {
		this.pendingFind = { key, repeat: false };
		return true;
	}

	run(key: string): boolean {
		return this.runKey(key);
	}

	runCharFind(key: 'f' | 't' | 'F' | 'T', ch: string, repeat: boolean): boolean {
		this.pendingFind = null;
		const moved = this.moveCharFind(key, ch);
		if (moved && !repeat) {
			this.lastFind = { key, ch };
		}
		return moved;
	}

	acceptChar(ch: string, repeat: boolean = false): boolean {
		const pending = this.pendingFind;
		if (!pending) {
			return false;
		}
		this.pendingFind = null;
		const moved = this.moveCharFind(pending.key, ch);
		if (moved) {
			this.lastFind = { key: pending.key, ch };
		}
		return moved;
	}

	repeatFind(backwards: boolean = false): boolean {
		if (!this.lastFind) {
			return false;
		}
		let key = this.lastFind.key;
		if (backwards) {
			key = { f: 'F', F: 'f', t: 'T', T: 't' }[key] as typeof key;
		}
		return this.moveCharFind(key, this.lastFind.ch);
	}

	private moveCharFind(key: 'f' | 't' | 'F' | 'T', ch: string): boolean {
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (!editor || !editor.hasModel() || !ch) {
			return false;
		}
		const model = editor.getModel();
		const position = editor.getPosition() ?? new Position(1, 1);
		const text = model.getLineContent(position.lineNumber);
		const backwards = key === 'F' || key === 'T';
		const stopBefore = key === 't' || key === 'T';
		const start = (backwards ? position.column - 2 : position.column);
		const from = backwards ? Math.min(start, text.length - 1) : start;
		let match = -1;
		if (backwards) {
			for (let i = Math.max(0, from); i >= 0; i--) {
				if (text[i] === ch) {
					match = i;
					break;
				}
			}
		} else {
			for (let i = Math.max(0, from); i < text.length; i++) {
				if (text[i] === ch) {
					match = i;
					break;
				}
			}
		}
		if (match < 0) {
			return false;
		}
		const column = match + 1 + (stopBefore ? (backwards ? 1 : -1) : 0);
		editor.setPosition(new Position(position.lineNumber, Math.max(1, Math.min(column, text.length + 1))));
		editor.revealPositionInCenterIfOutsideViewport(editor.getPosition()!);
		return true;
	}

	private dispatch(commandId: string): boolean {
		if (commandId === 'cursorLineEnd' || commandId === 'cursorLineStart') {
			this.commandService.executeCommand(commandId);
			return true;
		}
		this.commandService.executeCommand(commandId);
		return true;
	}
}

export function isFindKey(key: string): boolean {
	return FINDABLE.has(key);
}

export interface CharFindRequest {
	key: 'f' | 't' | 'F' | 'T';
}
