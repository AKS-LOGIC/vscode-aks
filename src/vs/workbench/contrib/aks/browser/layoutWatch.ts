/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Layout watcher for live hint chips.
 *
 * Panel sashes, sidebar toggles and view removals never fire `window.resize`,
 * so chips went stale whenever the workbench reflowed. This watches what
 * actually changes:
 *
 *  - ResizeObserver on the workbench (window resizes, panel splitters move the
 *    whole tree)
 *  - MutationObserver on body (childList = elements added/removed, style
 *    attributes = sash drags and panel resizes)
 *
 * and reports two levels of change: `onReposition` (cheap, rects only) and
 * `onRestructure` (debounced, chips must be rebuilt). Our own overlay is
 * filtered out so drawing chips cannot feed back into the watchers.
 */

export class LayoutWatcher {
	private ro: ResizeObserver | null = null;
	private mo: MutationObserver | null = null;
	private repositionTimer: number | null = null;
	private restructureTimer: number | null = null;
	private disposeFns: Array<() => void> = [];

	constructor(
		private readonly onReposition: () => void,
		private readonly onRestructure: () => void,
		private readonly restructureDelayMs = 150,
	) { }

	observe(): void {
		if (this.ro || this.mo) {
			return;
		}
		const root = document.querySelector<HTMLElement>('.monaco-workbench') ?? document.body;

		this.ro = new ResizeObserver(() => {
			this.scheduleReposition();
			this.scheduleRestructure();
		});
		this.ro.observe(root);

		this.mo = new MutationObserver((mutations) => {
			let reposition = false;
			let restructure = false;
			for (const m of mutations) {
				const target = m.target instanceof Element ? m.target : m.target.parentElement;
				if (target?.closest('[data-aks-overlay]')) {
					continue;
				}
				// Dropdowns/menus often appear by toggling display/class on an
				// existing container - that is as structural as an insertion.
				restructure = true;
				if (m.type !== 'childList') {
					reposition = true;
				}
			}
			if (reposition) {
				this.scheduleReposition();
			}
			if (restructure) {
				this.scheduleRestructure();
			}
		});
		this.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden', 'aria-hidden'] });

		const onWinResize = () => {
			this.scheduleReposition();
			this.scheduleRestructure();
		};
		window.addEventListener('resize', onWinResize);
		window.visualViewport?.addEventListener('resize', onWinResize);
		this.disposeFns.push(() => window.removeEventListener('resize', onWinResize));
		this.disposeFns.push(() => window.visualViewport?.removeEventListener('resize', onWinResize));
	}

	dispose(): void {
		this.ro?.disconnect();
		this.mo?.disconnect();
		this.ro = null;
		this.mo = null;
		for (const fn of this.disposeFns) {
			fn();
		}
		this.disposeFns = [];
		if (this.repositionTimer !== null) {
			window.clearTimeout(this.repositionTimer);
		}
		if (this.restructureTimer !== null) {
			window.clearTimeout(this.restructureTimer);
		}
	}

	private scheduleReposition(): void {
		if (this.repositionTimer !== null) {
			window.clearTimeout(this.repositionTimer);
		}
		this.repositionTimer = window.setTimeout(() => {
			this.repositionTimer = null;
			this.onReposition();
		}, 40);
	}

	private scheduleRestructure(): void {
		if (this.restructureTimer !== null) {
			window.clearTimeout(this.restructureTimer);
		}
		this.restructureTimer = window.setTimeout(() => {
			this.restructureTimer = null;
			this.onRestructure();
		}, this.restructureDelayMs);
	}
}
