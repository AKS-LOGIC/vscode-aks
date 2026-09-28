/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * SurfingKeys mode machine and global key routing.
 *
 * Modes:
 *  - normal: single keys are commands (f -> hints, hjkl -> motion/scroll, ...)
 *  - insert: keys pass through to the focused text field (detected via
 *            document.activeElement, including Monaco's hidden textarea)
 *  - hints:  labels are typed against the chip overlay
 *  - search: text is typed into a search buffer
 *  - help:   lists the active bindings
 *
 * Escape always forces `normal`, which is how you drive the editor without the
 * mouse and how `f` reaches the hint overlay even while a text field is focused.
 */

import { ICodeEditorService } from '../../../../editor/browser/services/codeEditorService.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { isEditableActive } from './focus.js';
import { collectTargets } from './hints.js';
import { HintOverlay } from './overlay.js';
import { DEFAULT_ALPHABET } from './labels.js';
import { EditorMotionsImpl } from './motions.js';
import { handleHintsKey, handleSearchKey } from './modeKeys.js';
import { VimEngine } from './vim.js';
import { HelpOverlay } from './help.js';

export type Mode = 'normal' | 'insert' | 'hints' | 'search' | 'help';

export class SurfingKeysController extends Disposable {
	mode: Mode = 'normal';
	typedLabel = '';
	searchBuffer = '';
	private prefix = '';
	private prefixTimer: number | null = null;
	readonly hints = new HintOverlay();
	private readonly help = new HelpOverlay();
	private readonly vim = new VimEngine();
	private pressedCharFind: 'f' | 't' | 'F' | 'T' | null = null;
	private repeatPending = false;

	constructor(
		private readonly motions: EditorMotionsImpl,
		@ICodeEditorService private readonly codeEditorService: ICodeEditorService,
		@ICommandService private readonly commandService: ICommandService,
		@IClipboardService private readonly clipboardService: IClipboardService,
	) {
		super();
		this.registerListeners();
	}

	private registerListeners(): void {
		this._register({
			dispose() {
				// listeners are attached to window and removed in dispose().
			}
		});
		this.vim.commandSink = (id, args) => { void this.commandService.executeCommand(id, args as never); };
		window.addEventListener('keydown', this.onKeyDown, true);
		window.addEventListener('focusin', this.onFocusIn, true);
		window.addEventListener('resize', this.onResize);
		this._register({
			dispose: () => {
				window.removeEventListener('keydown', this.onKeyDown, true);
				window.removeEventListener('focusin', this.onFocusIn, true);
				window.removeEventListener('resize', this.onResize);
			}
		});
	}

	private resizeTimer: number | null = null;

	/**
	 * Resizing moves every workbench element, so live chips have to be rebuilt.
	 * Debounced because resize fires continuously while dragging an edge; the
	 * workbench also needs a tick to finish its own relayout before we re-measure.
	 */
	private onResize = (): void => {
		if (this.mode !== 'hints') {
			return;
		}
		if (this.resizeTimer !== null) {
			window.clearTimeout(this.resizeTimer);
		}
		this.resizeTimer = window.setTimeout(() => this.rerenderHints(), 120);
	};

	private rerenderHints(): void {
		const targets = collectTargets();
		if (targets.length === 0) {
			this.hints.hide();
			this.typedLabel = '';
			this.mode = isEditableActive() ? 'insert' : 'normal';
			return;
		}
		this.hints.show(targets, DEFAULT_ALPHABET);
		if (this.typedLabel) {
			this.hints.type(this.typedLabel);
		}
	}

	private onFocusIn = (): void => {
		if (this.mode === 'hints' || this.mode === 'search' || this.mode === 'help') {
			return;
		}
		this.mode = isEditableActive() ? 'insert' : 'normal';
	};

	refreshMode(): void {
		if (this.mode === 'hints' || this.mode === 'search' || this.mode === 'help') {
			return;
		}
		this.mode = isEditableActive() ? 'insert' : 'normal';
	}

	private onKeyDown = (event: KeyboardEvent): void => {
		if (event.defaultPrevented) {
			return;
		}
		// A chord like Ctrl+Alt+F can always summon hints, even while typing.
		if (this.mode === 'hints') {
			this.onHintsKey(event);
			return;
		}
		if (this.mode === 'help') {
			if (event.key === 'Escape' || event.key === '?') {
				event.preventDefault();
				this.exitHelp();
			}
			return;
		}
		if (this.mode === 'search') {
			this.onSearchKey(event);
			return;
		}
		this.refreshMode();
		if (this.mode === 'insert') {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				this.exitInsert();
				return;
			}
			return;
		}
		this.onNormalKey(event);
	};

	/**
	 * Escape in a text field deactivates it completely: DOM focus is blurred and
	 * moved to the workbench sink, so the very next `f` opens hints instead of
	 * typing. VS Code's editor re-grabs focus on click, which is exactly what
	 * re-enters insert mode.
	 */
	private exitInsert(): void {
		this.mode = 'normal';
		const active = document.activeElement as HTMLElement | null;
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (editor && editor.hasTextFocus()) {
			editor.trigger('surfingkeys', 'cancelSelection', {});
		}
		active?.blur?.();
		const sink = document.querySelector<HTMLElement>('.monaco-workbench');
		if (sink) {
			sink.setAttribute('tabindex', '-1');
			sink.focus({ preventScroll: true });
		}
	}

	private enterHints(): void {
		this.refreshMode();
		this.typedLabel = '';
		this.pressedCharFind = null;
		const targets = collectTargets();
		if (targets.length === 0) {
			this.flash('No hints');
			this.mode = isEditableActive() ? 'insert' : 'normal';
			return;
		}
		this.hints.show(targets, DEFAULT_ALPHABET);
		this.mode = 'hints';
		this.flash(`${targets.length} hints`);
	}

	private onHintsKey(event: KeyboardEvent): void {
		handleHintsKey(this, event);
	}

	private onSearchKey(event: KeyboardEvent): void {
		handleSearchKey(this, event);
	}


	private onNormalKey(event: KeyboardEvent): void {
		if (event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		const key = event.key;
		// Vim engine owns command-mode editing whenever an editor is active.
		// Standalone f/F stay with SurfingKeys (hints); char-find lives in
		// operator-pending (df/cf/yf) and on t/T/;/,.
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (editor && editor.hasModel()) {
			if (this.vim.handle(key, editor)) {
				event.preventDefault();
				event.stopPropagation();
				return;
			}
		}
		// Two-key literals: g-prefixed motions.
		if (this.prefix === 'g') {
			this.prefix = '';
			if (key === 'g') {
				event.preventDefault();
				this.motions.run('gg');
				return;
			}
			if (key === 'e') {
				event.preventDefault();
				this.motions.run('ge');
				return;
			}
		}
		if (this.pressedCharFind && key.length === 1) {
			event.preventDefault();
			event.stopPropagation();
			this.motions.runCharFind(this.pressedCharFind, key, this.repeatPending);
			this.pressedCharFind = null;
			this.repeatPending = false;
			return;
		}

		switch (key) {
			case 'g':
				this.prefix = 'g';
				this.armPrefixTimeout();
				return;
			case 'Escape':
				event.preventDefault();
				this.prefix = '';
				return;
			case 'f': case 'F': case 't': case 'T':
				event.preventDefault();
				event.stopPropagation();
				this.enterHints();
				return;
			case '/':
				event.preventDefault();
				event.stopPropagation();
				this.searchBuffer = '';
				this.mode = 'search';
				this.flash('/');
				return;
			case '?':
				event.preventDefault();
				event.stopPropagation();
				this.enterHelp();
				return;
			case 'J': case 'K':
				event.preventDefault();
				this.commandService.executeCommand(key === 'J' ? 'workbench.action.previousEditor' : 'workbench.action.nextEditor');
				return;
			case 'H': case 'L':
				event.preventDefault();
				this.commandService.executeCommand(key === 'H' ? 'workbench.action.navigateLeft' : 'workbench.action.navigateRight');
				return;
			case 'y':
				if (this.prefix === 'y') {
					this.prefix = '';
					event.preventDefault();
					void this.copyActiveFilePath();
					return;
				}
				event.preventDefault();
				this.prefix = 'y';
				this.armPrefixTimeout();
				return;
			case 'r':
				event.preventDefault();
				this.commandService.executeCommand('workbench.action.files.save');
				return;
			case 'i': case 'a': case 'A': case 'I': case 'o': case 'O':
				event.preventDefault();
				this.enterInsertExplicit(key);
				return;
		}

		if (this.motions.canRun() && this.motions.run(key)) {
			event.preventDefault();
			event.stopPropagation();
			return;
		}

		// Scroll when the user is not editing a text file.
		switch (key) {
			case 'd': case 'u':
				event.preventDefault();
				this.scrollPage(key === 'd' ? 1 : -1);
				return;
			case 'R':
				event.preventDefault();
				this.scrollPage(-1);
				return;
		}
	}

	private enterInsertExplicit(key: string): void {
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (editor && editor.hasModel()) {
			editor.focus();
			const position = editor.getPosition()!;
			const model = editor.getModel();
			if (key === 'A') {
				editor.setPosition({ lineNumber: position.lineNumber, column: model.getLineMaxColumn(position.lineNumber) });
			} else if (key === 'I') {
				const line = model.getLineContent(position.lineNumber);
				const col = Math.max(1, line.trim().length ? line.indexOf(line.trim()[0]) + 1 : 1);
				editor.setPosition({ lineNumber: position.lineNumber, column: col });
			} else if (key === 'o') {
				this.commandService.executeCommand('editor.action.insertLineAfter');
			} else if (key === 'O') {
				this.commandService.executeCommand('editor.action.insertLineBefore');
			}
		}
		this.mode = 'insert';
	}

	private enterHelp(): void {
		this.help.show();
		this.mode = 'help';
	}

	private exitHelp(): void {
		this.help.hide();
		this.mode = isEditableActive() ? 'insert' : 'normal';
	}

	private armPrefixTimeout(): void {
		if (this.prefixTimer !== null) {
			window.clearTimeout(this.prefixTimer);
		}
		this.prefixTimer = window.setTimeout(() => (this.prefix = ''), 700);
	}

	private scrollPage(direction: number): void {
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (editor && editor.getDomNode()?.contains(document.activeElement)) {
			this.commandService.executeCommand(direction > 0 ? 'scrollPageDown' : 'scrollPageUp');
			return;
		}
		const target = document.scrollingElement ?? document.documentElement;
		target.scrollBy({ top: direction * (window.innerHeight * 0.5), behavior: 'auto' });
	}

	private async copyActiveFilePath(): Promise<void> {
		const uri = this.codeEditorService.getActiveCodeEditor()?.getModel()?.uri;
		if (uri) {
			await this.clipboardService.writeText(uri.scheme === 'file' ? uri.fsPath : uri.toString(true));
			this.flash('Path copied');
		}
	}

	executeCommand(id: string): void {
		this.commandService.executeCommand(id);
	}

	flash(text: string): void {
		this.help.flash(text);
	}

	override dispose(): void {
		this.hints.hide();
		this.help.hide();
		super.dispose();
	}
}

