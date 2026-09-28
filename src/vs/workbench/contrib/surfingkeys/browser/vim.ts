/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Vim editing engine merged with SurfingKeys (the "final plugin" key set).
 *
 * Command mode (after Esc deactivates a text field) applies vim motions,
 * operators, text objects, counts, marks and macros to the active editor.
 * SurfingKeys keeps its identity on the collisions: `f`/`F` open hints
 * standalone (char-find still works inside `d`/`c`/`y` operator-pending and
 * on `t`/`T`/`;`/`,`), `J`/`K` outside the editor switch tabs, `?` is help.
 *
 * All editing goes through the editor's text model, so undo history is shared
 * with normal typing.
 */

import { Position } from '../../../../editor/common/core/position.js';
import { Range } from '../../../../editor/common/core/range.js';
import { IActiveCodeEditor } from '../../../../editor/browser/editorBrowser.js';
import * as T from './vimText.js';
import { TextObjectKey } from './vimText.js';

type Operator = 'd' | 'c' | 'y' | '>' | '<' | null;

export class VimEngine {
	private count = 0;
	private op: Operator = null;
	private pending: string | null = null; // g, ', `, q, @, z
	private pendingFind: { key: 'f' | 't' | 'F' | 'T'; till: boolean; dir: 1 | -1 } | null = null;
	private lastFind: { ch: string; key: 'f' | 't' | 'F' | 'T' } | null = null;
	private stickyColumn: number | null = null;
	private visual: 'char' | 'line' | null = null;
	private visualAnchor: Position | null = null;
	private marks = new Map<string, Position>();
	private registers = new Map<string, string>();
	private macros = new Map<string, string[]>();
	private recording: string | null = null;
	private replayDepth = 0;

	/** Feed one key; returns true when consumed by vim. */
	handle(key: string, editor: IActiveCodeEditor): boolean {
		if (this.recording && this.replayDepth === 0 && key.length === 1) {
			this.macros.get(this.recording)!.push(key);
		}
		if (this.pendingFind && key.length === 1) {
			const f = this.pendingFind;
			this.pendingFind = null;
			const pos = T.findCharOnLine(editor.getModel(), this.cursor(editor), key, f.dir, f.till);
			if (pos) {
				this.lastFind = { ch: key, key: f.key };
				this.moveOrOperate(editor, pos);
			}
			return true;
		}
		if (this.pending) {
			const p = this.pending;
			this.pending = null;
			return this.handlePending(p, key, editor);
		}
		// counts
		if (/^[1-9]$/.test(key) || (key === '0' && this.count > 0)) {
			this.count = this.count * 10 + Number(key);
			return true;
		}
		if (this.op && (key === this.op || (this.op === 'd' && key === 'D'))) {
			return this.linewise(editor);
		}
		if ('dcy'.includes(key) && !this.op) {
			if (this.visual) { return this.applyVisual(editor, key as 'd' | 'c' | 'y'); }
			this.op = key as Operator;
			return true;
		}
		if (this.op && 'ia'.includes(key)) {
			this.pending = key + '#textobject';
			return true;
		}
		switch (key) {
			case 'g': this.pending = 'g'; return true;
			case '\'': case '`': this.pending = key; return true;
			case 'q': this.pending = 'q'; return true;
			case '@': this.pending = '@'; return true;
			case 'z': this.pending = 'z'; return true;
			case 'v': this.toggleVisual(editor, 'char'); return true;
			case 'V': this.toggleVisual(editor, 'line'); return true;
			case 'i': this.enterInsert(editor, 'i'); return true;
			case 'a': this.enterInsert(editor, 'a'); return true;
			case 'I': this.enterInsert(editor, 'I'); return true;
			case 'A': this.enterInsert(editor, 'A'); return true;
			case 'o': this.enterInsert(editor, 'o'); return true;
			case 'O': this.enterInsert(editor, 'O'); return true;
			case 's': this.enterInsert(editor, 's'); return true;
			case 'S': this.enterInsert(editor, 'S'); return true;
			case 'C': this.enterInsert(editor, 'C'); return true;
			case 'x': this.repeat(editor, () => this.deleteChars(editor, 1)); return true;
			case 'X': this.repeat(editor, () => this.deleteChars(editor, -1)); return true;
			case 'r': this.pending = 'r'; return true;
			case 'J': this.repeat(editor, () => this.join(editor)); return true;
			case 'u': this.cmd(editor, 'undo'); return true;
			case 'p': this.repeat(editor, () => this.paste(editor, 1)); return true;
			case 'P': this.repeat(editor, () => this.paste(editor, -1)); return true;
			case 't': this.armFind('t', editor); return true;
			case 'T': this.armFind('T', editor); return true;
			case ';': this.repeatFind(editor, false); return true;
			case ',': this.repeatFind(editor, true); return true;
			case 'n': this.cmd(editor, 'editor.action.nextMatchFindAction'); return true;
			case 'N': this.cmd(editor, 'editor.action.previousMatchFindAction'); return true;
			case '%': this.toBracket(editor); return true;
			case 'D': this.cutRange(editor, this.toEndOfLine(editor)); return true;
			case '~': this.repeat(editor, () => this.swapCase(editor)); return true;
			case 'm': this.pending = 'm'; return true;
		}
		if ('fF'.includes(key) && this.op) {
			this.armFind(key as 'f' | 'F', editor);
			return true;
		}
		// motions
		const target = this.motionTarget(key, editor);
		if (target) {
			this.moveOrOperate(editor, target);
			return true;
		}
		if (key === 'f' || key === 'F') { return false; } // SurfingKeys hints
		this.count = 0;
		this.op = null;
		return false;
	}

	// --- pending second keys -------------------------------------------

	private handlePending(p: string, key: string, editor: IActiveCodeEditor): boolean {
		if (p === 'g') {
			if (key === 'g') { this.moveOrOperate(editor, new Position(1, 1)); return true; }
			if (key === 'e') { this.moveOrOperate(editor, T.prevWordEnd(editor.getModel(), this.cursor(editor))); return true; }
			if (key === 'i') { this.enterInsert(editor, 'i'); return true; }
			this.cancel();
			return true;
		}
		if (p === 'q') {
			if (key === 'q') { this.cancel(); return true; }
			if (this.recording) { this.recording = null; return true; }
			this.macros.set(key, []);
			this.recording = key;
			return true;
		}
		if (p === '@') {
			if (key === '@') { key = this.lastReplayed ?? key; }
			this.replay(key, editor);
			return true;
		}
		if (p === 'r') {
			if (key.length === 1) { this.repeat(editor, () => this.replaceChar(editor, key)); }
			this.cancel();
			return true;
		}
		if (p === 'm') {
			this.marks.set(key, this.cursor(editor));
			this.cancel();
			return true;
		}
		if (p === '\'' || p === '`') {
			const mark = this.marks.get(key);
			if (mark) {
				this.moveOrOperate(editor, p === '\'' ? new Position(mark.lineNumber, 1) : mark);
			}
			return true;
		}
		if (p === 'z') {
			if (key === 'z') { this.cmd(editor, 'editor.action.centerEditorIfOffscreen'); }
			if (key === 't') { this.cmd(editor, 'editorScroll', { to: 'top' }); }
			if (key === 'b') { this.cmd(editor, 'editorScroll', { to: 'bottom' }); }
			return true;
		}
		if (p === 'i#textobject' || p === 'a#textobject') {
			const kind = (p[0] + key) as TextObjectKey;
			const range = T.textObjectRange(editor.getModel(), this.cursor(editor), kind);
			if (range) {
				if (this.op) { this.applyRange(editor, range); }
				else { editor.setSelection(range); this.visual = 'char'; this.visualAnchor = range.getStartPosition(); }
			} else { this.cancel(); }
			return true;
		}
		this.cancel();
		return true;
	}

	// --- motions -------------------------------------------------------

	private lastMotionLinewise = false;

	private motionTarget(key: string, editor: IActiveCodeEditor): Position | null {
		this.lastMotionLinewise = 'jGHL{}$'.includes(key) && 'jk'.includes(key) || key === 'G';
		const model = editor.getModel();
		const pos = this.cursor(editor);
		const n = this.takeCount();
		const col = this.stickyColumn ?? pos.column;
		const end = model.getLineCount();
		const lineLen = (ln: number) => model.getLineMaxColumn(ln);
		const clampLine = (ln: number) => Math.max(1, Math.min(ln, end));
		switch (key) {
			case 'h': return new Position(pos.lineNumber, Math.max(1, pos.column - n));
			case 'l': return new Position(pos.lineNumber, Math.min(lineLen(pos.lineNumber), pos.column + (this.op ? Math.max(0, n - 1) : n)));
			case 'j': case 'k': {
				const ln = clampLine(pos.lineNumber + (key === 'j' ? n : -n));
				this.stickyColumn = col;
				return new Position(ln, Math.min(col, lineLen(ln)));
			}
			case 'w': return T.nextWordStart(model, pos, false);
			case 'W': return T.nextWordStart(model, pos, true);
			case 'e': return T.wordEnd(model, pos, false);
			case 'E': return T.wordEnd(model, pos, true);
			case 'b': return T.prevWordStart(model, pos, false);
			case 'B': return T.prevWordStart(model, pos, true);
			case '0': this.stickyColumn = null; return new Position(pos.lineNumber, 1);
			case '^': {
				this.stickyColumn = null;
				const text = String(model.getLineContent(pos.lineNumber));
				return new Position(pos.lineNumber, text.search(/\S/) + 1 || 1);
			}
			case '$': {
				this.stickyColumn = null;
				const to = new Position(pos.lineNumber, lineLen(pos.lineNumber));
				return this.op ? to : new Position(pos.lineNumber, Math.max(1, to.column - (n > 1 ? 0 : 0)));
			}
			case '|': return new Position(pos.lineNumber, Math.min(n, lineLen(pos.lineNumber)));
			case 'G': this.stickyColumn = null; return new Position(this.count > 0 ? clampLine(this.count) : end, 1);
			case '{': return T.paragraphPos(model, pos, -1);
			case '}': return T.paragraphPos(model, pos, 1);
			case 'H': {
				const first = editor.getVisibleRanges()[0]?.startLineNumber ?? 1;
				return new Position(clampLine(first), 1);
			}
			case 'L': {
				const last = editor.getVisibleRanges()[0]?.endLineNumber ?? end;
				return new Position(clampLine(last), 1);
			}
			case 'M': {
				const r = editor.getVisibleRanges()[0];
				return new Position(clampLine(r ? Math.round((r.startLineNumber + r.endLineNumber) / 2) : end), 1);
			}
		}
		return null;
	}

	// --- applying -----------------------------------------------------

	private moveOrOperate(editor: IActiveCodeEditor, target: Position): void {
		if (this.op) {
			const from = this.cursor(editor);
			const linewise = this.linewisePending || (this.lastMotionLinewise && from.lineNumber !== target.lineNumber);
			const range = linewise
				? this.lineRange(from.lineNumber, target.lineNumber)
				: Range.fromPositions(from, target);
			this.applyRange(editor, range);
		} else if (this.visual) {
			editor.setSelection(Range.fromPositions(this.visualAnchor ?? this.cursor(editor), target));
			this.stickyColumn = null;
		} else {
			editor.setPosition(target);
			editor.revealPositionInCenterIfOutsideViewport(target);
			this.count = 0;
		}
	}

	private linewisePending = false;

	private applyRange(editor: IActiveCodeEditor, range: Range): void {
		const op = this.op;
		this.cancel();
		const model = editor.getModel();
		if (!op) {
			editor.setSelection(range);
			return;
		}
		if (op === 'y') {
			const text = model.getValueInRange(range);
			this.registers.set('"', text);
			return;
		}
		if (op === '>' || op === '<') {
			const indent = '\t';
			const start = range.startLineNumber, end2 = range.endLineNumber;
			for (let ln = start; ln <= end2; ln++) {
				const t = String(model.getLineContent(ln));
				editor.executeEdits('vim', [{ range: Range.fromPositions(new Position(ln, 1), new Position(ln, 1)), text: op === '>' ? indent : t.match(/^[ \t]/)?.[0] ?? '' }]);
			}
			return;
		}
		const text = model.getValueInRange(range);
		this.registers.set('"', text);
		if (op === 'c') {
			editor.executeEdits('vim', [{ range, text: '' }]);
			editor.setSelection(Range.fromPositions(range.getStartPosition(), range.getStartPosition()));
			this.enterInsert(editor, 'i');
		} else {
			editor.executeEdits('vim', [{ range, text: '' }]);
			editor.setPosition(range.getStartPosition());
		}
	}

	private linewise(editor: IActiveCodeEditor): boolean {
		const pos = this.cursor(editor);
		const range = this.lineRange(pos.lineNumber, pos.lineNumber);
		this.linewisePending = true;
		this.applyRange(editor, range);
		this.linewisePending = false;
		return true;
	}

	private applyVisual(editor: IActiveCodeEditor, op: 'd' | 'c' | 'y'): boolean {
		const sel = editor.getSelection();
		const range = this.visual === 'line' ? this.lineRange(sel.startLineNumber, sel.endLineNumber) : sel;
		this.visual = null;
		this.visualAnchor = null;
		this.op = op;
		this.applyRange(editor, range);
		return true;
	}

	// --- small edits ---------------------------------------------------

	private cursor(editor: IActiveCodeEditor): Position {
		return editor.getPosition() ?? new Position(1, 1);
	}

	private takeCount(): number {
		const n = this.count || 1;
		this.count = 0;
		return n;
	}

	private repeat(editor: IActiveCodeEditor, fn: () => void): void {
		const n = this.takeCount();
		for (let i = 0; i < n; i++) { fn(); }
	}

	private deleteChars(editor: IActiveCodeEditor, dir: 1 | -1): void {
		const pos = this.cursor(editor);
		const model = editor.getModel();
		const from = dir === 1 ? pos : new Position(pos.lineNumber, pos.column - 1);
		const to = dir === 1 ? new Position(pos.lineNumber, pos.column + 1) : pos;
		if (from.column < 1) { return; }
		const text = model.getValueInRange(Range.fromPositions(from, to));
		this.registers.set('"', text);
		editor.executeEdits('vim', [{ range: Range.fromPositions(from, to), text: '' }]);
	}

	private replaceChar(editor: IActiveCodeEditor, ch: string): void {
		const pos = this.cursor(editor);
		editor.executeEdits('vim', [{ range: Range.fromPositions(pos, new Position(pos.lineNumber, pos.column + 1)), text: ch }]);
	}

	private join(editor: IActiveCodeEditor): void {
		const pos = this.cursor(editor);
		const model = editor.getModel();
		if (pos.lineNumber >= model.getLineCount()) { return; }
		const next = String(model.getLineContent(pos.lineNumber + 1)).replace(/^\s+/, '');
		const eol = model.getLineMaxColumn(pos.lineNumber);
		const tail = String(model.getLineContent(pos.lineNumber)).replace(/\s+$/, '');
		editor.executeEdits('vim', [{ range: Range.fromPositions(new Position(pos.lineNumber, eol), new Position(pos.lineNumber + 1, model.getLineMaxColumn(pos.lineNumber + 1))), text: tail.endsWith(' ') || tail.endsWith('(') ? next : ' ' + next }]);
	}

	private swapCase(editor: IActiveCodeEditor): void {
		const pos = this.cursor(editor);
		const model = editor.getModel();
		const ch = String(model.getLineContent(pos.lineNumber)).charAt(pos.column - 1);
		if (!ch) { return; }
		const up = ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
		editor.executeEdits('vim', [{ range: Range.fromPositions(pos, new Position(pos.lineNumber, pos.column + 1)), text: up }]);
		editor.setPosition(new Position(pos.lineNumber, pos.column + 1));
	}

	private paste(editor: IActiveCodeEditor, dir: 1 | -1): void {
		const text = this.registers.get('"') ?? '';
		if (!text) { return; }
		const pos = this.cursor(editor);
		const at = dir === 1 ? new Position(pos.lineNumber, pos.column + 1) : pos;
		editor.executeEdits('vim', [{ range: Range.fromPositions(at, at), text }]);
		editor.setPosition(new Position(at.lineNumber, at.column + text.length));
	}

	private toEndOfLine(editor: IActiveCodeEditor): Range {
		const pos = this.cursor(editor);
		return Range.fromPositions(pos, new Position(pos.lineNumber, editor.getModel().getLineMaxColumn(pos.lineNumber)));
	}

	private lineRange(a: number, b: number): Range {
		const from = Math.min(a, b), to = Math.max(a, b);
		return new Range(from, 1, to + 1, 1);
	}

	private toBracket(editor: IActiveCodeEditor): void {
		const pos = T.matchBracket(editor.getModel(), this.cursor(editor));
		if (pos) { this.moveOrOperate(editor, pos); }
	}

	private armFind(key: 'f' | 'F' | 't' | 'T', editor: IActiveCodeEditor): void {
		const dir: 1 | -1 = key === 'F' || key === 'T' ? -1 : 1;
		const till = key === 't' || key === 'T';
		const n = this.takeCount();
		if (n > 1) {
			let p = this.cursor(editor);
			for (let i = 0; i < n; i++) {
				const hit = T.findCharOnLine(editor.getModel(), p, '', dir, till);
				if (!hit) { break; }
				p = hit;
			}
		}
		this.pendingFind = { key, till, dir };
	}

	private repeatFind(editor: IActiveCodeEditor, flip: boolean): void {
		const last = this.lastFind;
		if (!last) { return; }
		const map: Record<string, 'f' | 't' | 'F' | 'T'> = { f: 'F', F: 'f', t: 'T', T: 't' };
		const key = flip ? map[last.key] : last.key;
		const dir: 1 | -1 = key === 'F' || key === 'T' ? -1 : 1;
		const pos = T.findCharOnLine(editor.getModel(), this.cursor(editor), last.ch, dir, key === 't' || key === 'T');
		if (pos) { this.moveOrOperate(editor, pos); }
	}

	private enterInsert(editor: IActiveCodeEditor, where: 'i' | 'a' | 'I' | 'A' | 'o' | 'O' | 's' | 'S' | 'C'): void {
		const pos = this.cursor(editor);
		const model = editor.getModel();
		this.cancel();
		const focus = () => editor.focus();
		switch (where) {
			case 'i': focus(); return;
			case 'a': editor.setPosition(new Position(pos.lineNumber, pos.column + 1)); focus(); return;
			case 'I': {
				const text = String(model.getLineContent(pos.lineNumber));
				editor.setPosition(new Position(pos.lineNumber, text.search(/\S/) + 1 || 1));
				focus();
				return;
			}
			case 'A': editor.setPosition(new Position(pos.lineNumber, model.getLineMaxColumn(pos.lineNumber))); focus(); return;
			case 'o': case 'O': {
				const at = where === 'o' ? model.getLineMaxColumn(pos.lineNumber) : 1;
				const ln = where === 'o' ? pos.lineNumber : pos.lineNumber - 1;
				editor.executeEdits('vim', [{ range: Range.fromPositions(new Position(Math.max(1, ln), at), new Position(Math.max(1, ln), at)), text: '\n' }]);
				editor.setPosition(where === 'o' ? new Position(pos.lineNumber + 1, 1) : new Position(pos.lineNumber, 1));
				focus();
				return;
			}
			case 's': case 'C': {
				const range = where === 'C' ? this.toEndOfLine(editor)
					: Range.fromPositions(pos, new Position(pos.lineNumber, pos.column + 1));
				const text = model.getValueInRange(range);
				this.registers.set('"', text);
				editor.executeEdits('vim', [{ range, text: '' }]);
				editor.setPosition(range.getStartPosition());
				focus();
				return;
			}
		}
	}

	private toggleVisual(editor: IActiveCodeEditor, mode: 'char' | 'line'): void {
		if (this.visual === mode) {
			this.visual = null;
			this.visualAnchor = null;
			return;
		}
		this.visual = mode;
		this.visualAnchor = this.cursor(editor);
	}

	private cmd(editor: IActiveCodeEditor, id: string, args?: unknown): void {
		// editor-scoped commands go through VS Code's command layer
		this.commandSink?.(id, args);
	}

	commandSink: ((id: string, args?: unknown) => void) | null = null;

	private lastReplayed: string | null = null;

	private replay(key: string, editor: IActiveCodeEditor): void {
		const keys = this.macros.get(key);
		if (!keys || this.replayDepth > 4) { return; }
		this.lastReplayed = key;
		this.replayDepth++;
		for (const k of keys) { this.handle(k, editor); }
		this.replayDepth--;
	}

	private cancel(): void {
		this.count = 0;
		this.op = null;
		this.pending = null;
		this.pendingFind = null;
	}
}
