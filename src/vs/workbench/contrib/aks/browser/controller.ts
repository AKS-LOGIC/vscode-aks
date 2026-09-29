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
import { isEditableActive, isWebviewElement } from './focus.js';
import { collectTargets, overlayRoots } from './hints.js';
import { activeWebviewElements } from '../../webview/browser/webviewElement.js';

export function scrollWebview(target: Element | null, deltaY: number): void {
	for (const webview of activeWebviewElements) {
		if (webview.element === target || (target instanceof Node && webview.element?.contains(target)) || webview.isActiveElement()) {
			webview.scrollAksWebview(deltaY);
			return;
		}
	}
	for (const webview of activeWebviewElements) {
		webview.scrollAksWebview(deltaY);
		return;
	}
	if (target instanceof HTMLElement) {
		target.scrollBy({ top: deltaY, behavior: 'auto' });
	}
}
import { HintOverlay } from './overlay.js';
import { DEFAULT_ALPHABET } from './labels.js';
import { EditorMotionsImpl } from './motions.js';
import { handleHintsKey, handleSearchKey } from './modeKeys.js';
import { VimEngine } from './vim.js';
import { LayoutWatcher } from './layoutWatch.js';
import { HelpOverlay } from './help.js';

export type Mode = 'normal' | 'insert' | 'hints' | 'search' | 'help';

export class SurfingKeysController extends Disposable {
	mode: Mode = 'normal';
	typedLabel = '';
	searchBuffer = '';
	private prefix = '';
	private prefixTimer: number | null = null;
	private altQPrefix = false;
	private altQPrefixTimer: number | null = null;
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
		this.layoutWatcher.observe();
		window.addEventListener('keydown', this.onKeyDown, true);
		window.addEventListener('focusin', this.onFocusIn, true);
		this._register({
			dispose: () => {
				window.removeEventListener('keydown', this.onKeyDown, true);
				window.removeEventListener('focusin', this.onFocusIn, true);
			}
		});
	}

	private layoutWatcher = new LayoutWatcher(
		() => { if (this.mode === 'hints') { this.hints.reposition(); } },
		() => { if (this.mode === 'hints') { this.rerenderHints(); } },
	);

	rerenderHints(): void {
		const targets = collectTargets();
		if (targets.length === 0) {
			this.hints.hide();
			this.typedLabel = '';
			this.mode = isEditableActive() ? 'insert' : 'normal';
			return;
		}
		// Labels are reassigned on re-collect (a dropdown changes the target
		// set), so any typed prefix is stale and resets.
		this.typedLabel = '';
		this.hints.show(targets, DEFAULT_ALPHABET);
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
		// Ctrl+Alt+H opens AKS help from anywhere (F1 is bound by VS Code itself).
		if (event.ctrlKey && event.altKey && !event.shiftKey && event.key.toLowerCase() === 'h') {
			event.preventDefault();
			event.stopPropagation();
			this.enterHelp();
			return;
		}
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
		const editable = isEditableActive(event.target);
		if (editable && this.mode === 'normal') {
			this.mode = 'insert';
		}
		if (this.mode === 'insert' || editable) {
			// Alt+q Alt+q chord in insert/editable mode triggers hints without typing qq into the text field
			if (event.altKey && !event.ctrlKey && !event.metaKey && (event.key === 'q' || event.key === 'Q')) {
				event.preventDefault();
				event.stopPropagation();
				if (this.altQPrefix) {
					this.altQPrefix = false;
					this.exitInsert();
					this.enterHints();
					return;
				}
				this.altQPrefix = true;
				this.armAltQPrefixTimeout();
				return;
			}
			if (event.key === 'Escape') {
				if (overlayRoots().length > 0) {
					return;
				}
				event.preventDefault();
				event.stopPropagation();
				this.exitInsert();
				return;
			}
			const editor = this.codeEditorService.getActiveCodeEditor();
			const isEditorFocused = editor && (editor.hasTextFocus() || editor.hasWidgetFocus());
			if (isEditorFocused && editor && editor.hasModel() &&
				this.vim.handleInsertKey(event.key, editor, event.ctrlKey || event.metaKey)) {
				event.preventDefault();
				event.stopPropagation();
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
		this.vim.replaceMode = false;
		const editor = this.codeEditorService.getActiveCodeEditor();
		const isEditorFocused = editor && editor.hasTextFocus();
		if (isEditorFocused) {
			editor.trigger('surfingkeys', 'cancelSelection', {});
		} else {
			const active = document.activeElement as HTMLElement | null;
			active?.blur?.();
			for (const webview of activeWebviewElements) {
				webview.blurAksWebview();
			}
			const sink = document.querySelector<HTMLElement>('.monaco-workbench');
			if (sink) {
				sink.setAttribute('tabindex', '-1');
				sink.focus({ preventScroll: true });
			}
		}
	}

	private enterHints(): void {
		this.typedLabel = '';
		this.pressedCharFind = null;
		for (const webview of activeWebviewElements) {
			webview.requestAksTargets();
		}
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
		const key = event.key;
		const popups = overlayRoots();
		const hasPopup = popups.length > 0;
		const inWebview = isWebviewElement(event.target as Element) || isWebviewElement(document.activeElement);

		// When a popup / dropdown / menu is open, or focus is inside an extension panel webview,
		// background editor vim must NOT hijack input.
		if (!hasPopup && !inWebview) {
			// Vim engine owns command-mode editing whenever an editor is active.
			// Standalone f/F are vim char-find; hints live on the dead-key chord qq.
			const editor = this.codeEditorService.getActiveCodeEditor();
			const isEditorFocused = editor && (editor.hasTextFocus() || editor.hasWidgetFocus());
			if (isEditorFocused && editor && editor.hasModel()) {
				const ctrlOnly = event.ctrlKey && !event.metaKey && !event.altKey;
				const token = ctrlOnly ? `ctrl-${key.toLowerCase()}`
					: (event.metaKey || event.ctrlKey || event.altKey ? '' : key);
				if (token && this.vim.handle(token, editor)) {
					event.preventDefault();
					event.stopPropagation();
					if (this.vim.insertRequested) {
						this.vim.insertRequested = false;
						this.mode = 'insert';
					}
					return;
				}
			}
		}

		if (event.metaKey || event.ctrlKey || event.altKey) {
			if (inWebview) {
				const activeEl = isWebviewElement(event.target as Element) ? (event.target as Element) : document.activeElement;
				if (event.ctrlKey && !event.metaKey && !event.altKey && key.toLowerCase() === 'd') {
					event.preventDefault();
					event.stopPropagation();
					scrollWebview(activeEl, window.innerHeight * 0.5);
					return;
				}
				if (event.ctrlKey && !event.metaKey && !event.altKey && key.toLowerCase() === 'u') {
					event.preventDefault();
					event.stopPropagation();
					scrollWebview(activeEl, -window.innerHeight * 0.5);
					return;
				}
			}
			return;
		}
		// qq -> hints (two-key chord; q is unbound because macros are out of scope)
		if (this.prefix === 'q') {
			this.prefix = '';
			if (key === 'q') {
				event.preventDefault();
				this.enterHints();
				return;
			}
		}
		if (this.pressedCharFind && key.length === 1 && !hasPopup && !inWebview) {
			event.preventDefault();
			event.stopPropagation();
			this.motions.runCharFind(this.pressedCharFind, key, this.repeatPending);
			this.pressedCharFind = null;
			this.repeatPending = false;
			return;
		}

		// When a popup / dropdown is open, only intercept 'q' (for qq hints chord).
		// Let all other keys (arrows, enter, escape, mnemonics) pass through to the menu!
		if (hasPopup) {
			if (key === 'q') {
				this.prefix = 'q';
				this.armPrefixTimeout();
				return;
			}
			this.prefix = '';
			return;
		}

		// When inside a webview / extension panel (e.g. Kilo Code):
		if (inWebview) {
			const activeEl = isWebviewElement(event.target as Element) ? (event.target as Element) : document.activeElement;
			switch (key) {
				case 'q':
					this.prefix = 'q';
					this.armPrefixTimeout();
					return;
				case 'j':
					event.preventDefault();
					event.stopPropagation();
					scrollWebview(activeEl, 60);
					return;
				case 'k':
					event.preventDefault();
					event.stopPropagation();
					scrollWebview(activeEl, -60);
					return;
				case 'i': case 'a': case 'I': case 'A':
					this.mode = 'insert';
					this.flash('INSERT');
					return;
				case 'Escape':
					this.prefix = '';
					this.exitInsert();
					return;
				default:
					return;
			}
		}

		switch (key) {
			case 'q':
				this.prefix = 'q';
				this.armPrefixTimeout();
				return;
			case 'Escape':
				event.preventDefault();
				this.prefix = '';
				this.exitInsert();
				return;
			case '/': case '?':
				event.preventDefault();
				event.stopPropagation();
				this.commandService.executeCommand('actions.find');
				return;
			case ':':
				event.preventDefault();
				event.stopPropagation();
				this.commandService.executeCommand('workbench.action.showCommands');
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
		const isEditorFocused = editor && (editor.hasTextFocus() || editor.hasWidgetFocus());
		if (isEditorFocused && editor && editor.hasModel()) {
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

	private armAltQPrefixTimeout(): void {
		if (this.altQPrefixTimer !== null) {
			window.clearTimeout(this.altQPrefixTimer);
		}
		this.altQPrefixTimer = window.setTimeout(() => (this.altQPrefix = false), 700);
	}

	private scrollPage(direction: number): void {
		const editor = this.codeEditorService.getActiveCodeEditor();
		if (editor && editor.getDomNode()?.contains(document.activeElement)) {
			this.commandService.executeCommand(direction > 0 ? 'scrollPageDown' : 'scrollPageUp');
			return;
		}
		if (isWebviewElement(document.activeElement)) {
			scrollWebview(document.activeElement, direction * (window.innerHeight * 0.5));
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
		this.layoutWatcher.dispose();
		this.hints.hide();
		this.help.hide();
		super.dispose();
	}
}

