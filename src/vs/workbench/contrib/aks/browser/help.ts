/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** SurfingKeys help panel (`?`) and transient status flashes. */

const HELP_ROWS: Array<[string, string]> = [
	['f / F / t / T', 'hints - click, focus or open any control'],
	['j k h l', 'move cursor / scroll the page'],
	['w b e', 'word motions'],
	['0 $', 'line start / end'],
	['gg G', 'file start / end'],
	['d u', 'page down / up'],
	['f then char', 'find character on the line (f/t/F/T)'],
	['; ,', 'repeat last character find'],
	['/ n N', 'find in file + next / previous match'],
	['J K', 'previous / next editor'],
	['H L', 'previous / next editor group'],
	['y y', 'copy active file path'],
	['r', 'save file'],
	['i a A I', 'insert modes (i at cursor, a after, A end, I first non-blank)'],
	['o O', 'open line below / above and insert'],
	['Esc', 'force normal mode (works from inside a text field)'],
	['Ctrl+Alt+F', 'hints from any mode'],
	['?', 'this help'],
];

export class HelpOverlay {
	private root: HTMLElement | null = null;
	private flashElement: HTMLElement | null = null;
	private flashTimer: number | null = null;

	show(): void {
		this.hide();
		const root = document.createElement('div');
		root.className = 'aks-help';
		root.setAttribute('data-aks-overlay', 'help');
		Object.assign(root.style, {
			position: 'fixed', left: '50%', top: '12%', transform: 'translateX(-50%)',
			zIndex: '2147483647', background: 'rgba(20,20,24,.96)', color: '#e6e6e6',
			border: '1px solid #4a4a55', borderRadius: '6px', padding: '14px 20px',
			font: '13px/1.55 monospace', boxShadow: '0 8px 30px rgba(0,0,0,.5)',
			maxWidth: '720px', whiteSpace: 'pre'
		} satisfies Partial<CSSStyleDeclaration>);
		const rows = HELP_ROWS.map(([key, what]) => `${key.padEnd(16, ' ')}${what}`).join('\n');
		root.textContent = `SurfingKeys for VS Code\n\n${rows}\n\nPress Esc or ? to close`;
		document.body.append(root);
		this.root = root;
	}

	hide(): void {
		this.root?.remove();
		this.root = null;
	}

	flash(text: string): void {
		if (!this.flashElement) {
			const el = document.createElement('div');
			el.className = 'aks-flash';
			el.setAttribute('data-aks-overlay', 'flash');
			Object.assign(el.style, {
				position: 'fixed', right: '16px', bottom: '16px', zIndex: '2147483647',
				background: 'rgba(20,20,24,.92)', color: '#ffd66e', border: '1px solid #5a5236',
				borderRadius: '4px', padding: '6px 10px', font: '12px/1.3 monospace',
				pointerEvents: 'none', maxWidth: '420px', overflow: 'hidden'
			} satisfies Partial<CSSStyleDeclaration>);
			document.body.append(el);
			this.flashElement = el;
		}
		this.flashElement.textContent = text;
		this.flashElement.style.display = '';
		if (this.flashTimer !== null) {
			window.clearTimeout(this.flashTimer);
		}
		this.flashTimer = window.setTimeout(() => {
			if (this.flashElement) {
				this.flashElement.style.display = 'none';
			}
		}, 900);
	}

	hideFlash(): void {
		if (this.flashTimer !== null) {
			window.clearTimeout(this.flashTimer);
		}
		this.flashElement?.remove();
		this.flashElement = null;
	}
}
