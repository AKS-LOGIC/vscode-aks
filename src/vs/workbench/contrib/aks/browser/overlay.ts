/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/** Chip overlay: the SurfingKeys yellow hint markers drawn above the workbench. */

import { HintTarget, chipOrigin, chipFontSize, getElementBoundingRect } from './hints.js';
import { DEFAULT_ALPHABET, generateLabels, splitLabel } from './labels.js';

export interface Chip {
	target: HintTarget;
	root: HTMLElement;
	matched: HTMLElement;
	rest: HTMLElement;
	filtered: boolean;
}

export class HintOverlay {
	private container: HTMLElement | null = null;
	private chips: Chip[] = [];

	get length(): number {
		return this.chips.length;
	}

	show(targets: HintTarget[], alphabet: string = DEFAULT_ALPHABET): void {
		this.hide();
		const labels = generateLabels(alphabet, targets.length);
		const container = document.createElement('div');
		container.className = 'aks-chips';
		container.setAttribute('data-aks-overlay', 'hints');
		Object.assign(container.style, {
			position: 'fixed', inset: '0', zIndex: '2147483646',
			pointerEvents: 'none', overflow: 'hidden', margin: '0', padding: '0'
		} satisfies Partial<CSSStyleDeclaration>);
		const style = document.createElement('style');
		style.textContent = `
			.aks-chips .aks-chip {
				background: transparent !important;
				border: 1px solid rgba(255, 230, 0, 0.75) !important;
				border-radius: 2px !important;
				box-sizing: border-box !important;
			}
			.aks-chips .aks-chip span {
				color: transparent !important;
				-webkit-text-fill-color: transparent !important;
				-webkit-text-stroke: 1px #FFE600 !important;
				text-shadow: none !important;
			}
			.aks-chips .aks-chip-matched {
				opacity: 0.35 !important;
			}
		`;
		container.append(style);
		for (let i = 0; i < targets.length; i++) {
			const target = targets[i];
			target.label = labels[i];
			const fontSize = Math.max(11, chipFontSize(target.rect));
			const origin = chipOrigin(target.rect, fontSize);
			const root = document.createElement('div');
			root.className = 'aks-chip';
			root.setAttribute('data-aks-overlay', 'chip');
			Object.assign(root.style, {
				position: 'absolute',
				left: `${Math.round(origin.x)}px`,
				top: `${Math.round(origin.y)}px`,
				transform: 'translate(-50%, -50%)',
				background: 'transparent',
				color: 'transparent',
				borderRadius: '2px',
				border: '1px solid rgba(255, 230, 0, 0.75)',
				font: `bold ${fontSize}px/1.0 monospace`,
				padding: '0 2px',
				lineHeight: '1.0',
				letterSpacing: '0.04em',
				whiteSpace: 'nowrap', userSelect: 'none'
			} satisfies Partial<CSSStyleDeclaration>);
			root.style.setProperty('-webkit-text-stroke', '1px #FFE600');
			root.style.setProperty('-webkit-text-fill-color', 'transparent');
			const matched = document.createElement('span');
			matched.className = 'aks-chip-matched';
			matched.textContent = '';
			matched.style.setProperty('-webkit-text-stroke', '1px #FFE600');
			matched.style.setProperty('-webkit-text-fill-color', 'transparent');
			matched.style.color = 'transparent';
			matched.style.opacity = '0.35';
			const rest = document.createElement('span');
			rest.className = 'aks-chip-rest';
			rest.textContent = target.label;
			rest.style.setProperty('-webkit-text-stroke', '1px #FFE600');
			rest.style.setProperty('-webkit-text-fill-color', 'transparent');
			rest.style.color = 'transparent';
			root.append(matched, rest);
			container.append(root);
			this.chips.push({ target, root, matched, rest, filtered: false });
		}
		document.body.append(container);
		this.container = container;
	}

	/** Returns the target when one label is now complete, or null otherwise. */
	type(typed: string): { complete: HintTarget | null; remaining: number } {
		let remaining = 0;
		let complete: HintTarget | null = null;
		for (const chip of this.chips) {
			const { matched, rest } = splitLabel(chip.target.label, typed);
			const stillIn = chip.target.label.indexOf(typed) === 0;
			chip.filtered = !stillIn;
			chip.root.style.display = stillIn ? '' : 'none';
			if (stillIn) {
				chip.matched.textContent = matched;
				chip.rest.textContent = rest;
				remaining++;
				if (rest.length === 0) {
					complete = chip.target;
				}
			}
		}
		return { complete, remaining };
	}

	/** Re-measure live element rects and move/resize every chip in place. */
	reposition(): void {
		for (const chip of this.chips) {
			const rect = chip.target.customActivate ? chip.target.rect : getElementBoundingRect(chip.target.element);
			chip.target.rect = rect;
			const fontSize = Math.max(11, chipFontSize(rect));
			const origin = chipOrigin(rect, fontSize);
			chip.root.style.left = `${Math.round(origin.x)}px`;
			chip.root.style.top = `${Math.round(origin.y)}px`;
			chip.root.style.font = `bold ${fontSize}px/1.0 monospace`;
			chip.root.style.padding = '0 2px';
			chip.root.style.lineHeight = '1.0';
			const offscreen = rect.width < 2 || rect.height < 2 ||
				rect.bottom <= 0 || rect.right <= 0 ||
				rect.top >= (window.innerHeight || 0) || rect.left >= (window.innerWidth || 0);
			chip.root.style.display = chip.filtered || offscreen ? 'none' : '';
		}
	}

	visible(): HintTarget[] {
		return this.chips.filter(chip => chip.root.style.display !== 'none').map(chip => chip.target);
	}

	hide(): void {
		this.container?.remove();
		this.container = null;
		this.chips = [];
	}
}
