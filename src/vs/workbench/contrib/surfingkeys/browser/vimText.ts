/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Pure vim text-geometry helpers over an ITextModel: word/WORD motions,
 * char-find, bracket matching, paragraphs and text objects. Kept separate
 * from the engine so the scanning logic stays testable and out of the way.
 */

import { Position } from '../../../../editor/common/core/position.js';
import { Range } from '../../../../editor/common/core/range.js';

export interface LineSource {
	getLineCount(): number;
	getLineContent(lineNumber: number): number | string | { length: number; charAt(i: number): string };
	getLineMaxColumn(lineNumber: number): number;
}

type Line = string;

function line(m: LineSource, n: number): Line {
	const c = m.getLineContent(n);
	return typeof c === 'string' ? c : String(c);
}

export type CharClass = 0 | 1 | 2; // space | word | punct

export function classOf(ch: string): CharClass {
	if (!ch || /\s/.test(ch)) { return 0; }
	if (/[A-Za-z0-9_]/.test(ch)) { return 1; }
	return 2;
}

function charAt(m: LineSource, p: Position): string {
	return line(m, p.lineNumber).charAt(p.column - 1);
}

/** Next word/WORD start (vim `w`/`W`). */
export function nextWordStart(m: LineSource, from: Position, big: boolean): Position {
	let pos = from;
	const endLine = m.getLineCount();
	let guard = 0;
	while (guard++ < 20000) {
		const text = line(m, pos.lineNumber);
		if (pos.column > text.length) {
			if (pos.lineNumber >= endLine) { return new Position(endLine, Math.max(1, line(m, endLine).length)); }
			pos = new Position(pos.lineNumber + 1, 1);
			continue;
		}
		const cls = classOf(text.charAt(pos.column - 1));
		if (cls === 0) {
			pos = new Position(pos.lineNumber, pos.column + 1);
			continue;
		}
		// skip the remainder of the current run
		let col = pos.column;
		while (col <= text.length && classOf(text.charAt(col - 1)) === cls) { col++; }
		if (big && cls === 1) {
			while (col <= text.length && classOf(text.charAt(col - 1)) !== 0) { col++; }
		}
		pos = new Position(pos.lineNumber, col);
		const t2 = line(m, pos.lineNumber);
		if (pos.column <= t2.length && classOf(t2.charAt(pos.column - 1)) !== 0) {
			return pos; // moved to a new non-space run on the same line
		}
	}
	return pos;
}

/** End of word/WORD (vim `e`/`E`). */
export function wordEnd(m: LineSource, from: Position, big: boolean): Position {
	let pos = new Position(from.lineNumber, from.column + 1);
	const endLine = m.getLineCount();
	let guard = 0;
	while (guard++ < 20000) {
		if (pos.lineNumber > endLine) { return new Position(endLine, Math.max(1, line(m, endLine).length)); }
		const text = line(m, pos.lineNumber);
		if (pos.column > text.length) {
			pos = new Position(pos.lineNumber + 1, 1);
			continue;
		}
		const cls = classOf(text.charAt(pos.column - 1));
		if (cls === 0) { pos = new Position(pos.lineNumber, pos.column + 1); continue; }
		let col = pos.column;
		while (col < text.length && classOf(text.charAt(col)) === cls) { col++; }
		if (big && cls === 1) {
			while (col < text.length && classOf(text.charAt(col)) !== 0) { col++; }
		}
		return new Position(pos.lineNumber, col);
	}
	return pos;
}

/** Previous word start (vim `b`/`B`). */
export function prevWordStart(m: LineSource, from: Position, big: boolean): Position {
	let pos = new Position(from.lineNumber, from.column - 1);
	let guard = 0;
	while (guard++ < 20000) {
		if (pos.column < 1) {
			if (pos.lineNumber <= 1) { return new Position(1, 1); }
			const prevLen = line(m, pos.lineNumber - 1).length;
			pos = new Position(pos.lineNumber - 1, Math.max(1, prevLen));
			continue;
		}
		const text = line(m, pos.lineNumber);
		const cls = classOf(text.charAt(pos.column - 1));
		if (cls === 0) { pos = new Position(pos.lineNumber, pos.column - 1); continue; }
		let col = pos.column;
		while (col > 1 && classOf(text.charAt(col - 2)) === cls) { col--; }
		if (big && cls === 1) {
			while (col > 1 && classOf(text.charAt(col - 2)) !== 0) { col--; }
		}
		return new Position(pos.lineNumber, col);
	}
	return pos;
}

/** vim `ge`: end of previous word. */
export function prevWordEnd(m: LineSource, from: Position): Position {
	let pos = prevWordStart(m, from, false);
	if (pos.equals(from)) { pos = prevWordStart(m, new Position(from.lineNumber, from.column - 1), false); }
	return pos;
}

/** vim f/t/F/T: first `ch` on the line. `till` stops just before/after. */
export function findCharOnLine(m: LineSource, from: Position, ch: string, dir: 1 | -1, till: boolean): Position | null {
	const text = line(m, from.lineNumber);
	const start = from.column - 1 + dir;
	for (let i = start; i >= 0 && i < text.length; i += dir) {
		if (text.charAt(i) === ch) {
			const col = i + 1 - (till ? dir : 0);
			return new Position(from.lineNumber, Math.max(1, Math.min(col, text.length)));
		}
	}
	return null;
}

const OPEN = '([{';
const CLOSE = ')]}';
const PAIR: Record<string, string> = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' };

/** vim %: matching bracket position (scans the model both ways). */
export function matchBracket(m: LineSource, from: Position): Position | null {
	const text = line(m, from.lineNumber);
	let startCol = from.column - 1;
	while (startCol < text.length && !'()[]{}'.includes(text.charAt(startCol))) { startCol++; }
	const ch = text.charAt(startCol);
	if (!ch) { return null; }
	const dir = OPEN.includes(ch) ? 1 : -1;
	let depth = 0;
	for (let ln = from.lineNumber; ln >= 1 && ln <= m.getLineCount(); ln += dir === 1 ? 1 : -1) {
		const t = line(m, ln);
		for (let i = ln === from.lineNumber ? startCol : (dir === 1 ? 0 : t.length - 1);
			i >= 0 && i < t.length; i += dir) {
			const c = t.charAt(i);
			if (c === ch) { depth++; }
			else if (c === PAIR[ch]) {
				depth--;
				if (depth === 0) { return new Position(ln, i + 1); }
			}
		}
	}
	return null;
}

/** vim { / }: previous/next blank line (paragraph edge). */
export function paragraphPos(m: LineSource, from: Position, dir: 1 | -1): Position {
	let ln = from.lineNumber;
	const end = m.getLineCount();
	while (ln >= 1 && ln <= end) {
		ln += dir;
		if (ln < 1) { return new Position(1, 1); }
		if (ln > end) { return new Position(end, Math.max(1, line(m, end).length)); }
		if (line(m, ln).trim() === '') {
			return dir === 1 ? new Position(ln, 1) : new Position(ln, Math.max(1, line(m, ln).length));
		}
	}
	return from;
}

export type TextObjectKey =
	'iw' | 'aw' | 'iW' | 'aW' |
	'i"' | 'a"' | 'i\'' | 'a\'' | 'i`' | 'a`' |
	'i(' | 'a(' | 'i[' | 'a[' | 'i{' | 'a{' | 'i<' | 'a<';

/** vim text objects: returns the range to operate on, or null. */
export function textObjectRange(m: LineSource, from: Position, key: TextObjectKey): Range | null {
	const inner = key[0] === 'i';
	const kind = key[1];
	if (kind === 'w' || kind === 'W') {
		const big = kind === 'W';
		const text = line(m, from.lineNumber);
		let col = Math.min(from.column - 1, Math.max(0, text.length - 1));
		if (classOf(text.charAt(col)) === 0 && col > 0) { col--; }
		const cls = classOf(text.charAt(col));
		let a = col, b = col;
		while (a > 0 && (big ? classOf(text.charAt(a - 1)) !== 0 : classOf(text.charAt(a - 1)) === cls)) { a--; }
		while (b < text.length && (big ? classOf(text.charAt(b)) !== 0 : classOf(text.charAt(b)) === cls)) { b++; }
		if (!inner) {
			if (b < text.length && classOf(text.charAt(b)) === 0) {
				while (b < text.length && classOf(text.charAt(b)) === 0) { b++; }
			} else if (a > 0) {
				while (a > 0 && classOf(text.charAt(a - 1)) === 0) { a--; }
			}
		}
		return Range.fromPositions(new Position(from.lineNumber, a + 1), new Position(from.lineNumber, Math.max(a + 2, b + 1)));
	}
	// quoted / bracketed objects
	const closeOf: Record<string, string> = { '"': '"', '\'': '\'', '`': '`', '(': ')', '[': ']', '{': '}', '<': '>' };
	const openOf: Record<string, string> = { '"': '"', '\'': '\'', '`': '`', '(': '(', '[': '[', '{': '{', '<': '<' };
	const close = closeOf[kind];
	if (!close) { return null; }
	let openPos: Position | null = null, closePos: Position | null = null;
	const scan = (ln: number, fromCol: number, toCol: number, step: number) => {
		const t = line(m, ln);
		for (let i = fromCol; i !== toCol; i += step) {
			const c = t.charAt(i);
			if (c === openOf[kind] && !openPos) {
				openPos = new Position(ln, i + 1);
			} else if (c === close && openPos) {
				closePos = new Position(ln, i + 1);
				return true;
			}
		}
		return false;
	};
	scan(from.lineNumber, from.column - 1, -1, -1);
	if (!openPos) { scan(from.lineNumber, from.column, line(m, from.lineNumber).length, 1); }
	if (openPos && closePos) {
		const o = openPos as Position, c = closePos as Position;
		if (inner) {
			return Range.fromPositions(new Position(o.lineNumber, o.column + 1), c);
		}
		return Range.fromPositions(o, new Position(c.lineNumber, c.column));
	}
	// quote pairs: fall back to whole-line quoted span search
	if (kind === '"' || kind === '\'' || kind === '`') {
		const t = line(m, from.lineNumber);
		const idx = t.indexOf(kind);
		const last = t.lastIndexOf(kind);
		if (idx >= 0 && last > idx) {
			const a = inner ? idx + 2 : idx + 1;
			const b = inner ? last + 1 : last + 2;
			return Range.fromPositions(new Position(from.lineNumber, a), new Position(from.lineNumber, b));
		}
	}
	return null;
}
