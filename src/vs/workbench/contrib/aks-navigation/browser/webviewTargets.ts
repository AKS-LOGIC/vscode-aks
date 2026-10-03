/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Webview target collection for aks-navigation.
 *
 * SurfingKeys needs to draw hints over targets that live *inside* a webview's
 * iframe, which it cannot reach from the workbench DOM. The preload script
 * reports the target rectangles in the iframe's own coordinate space; this
 * module owns the translation of those rectangles into workbench/screen space
 * and the registry of live webviews.
 *
 * This lives here rather than in `webview/browser/webviewElement.ts` so that
 * `webviewElement.ts` only needs a thin registration hook, and so aks-navigation
 * depends on this module instead of on the upstream webview implementation.
 */

/** A target rectangle as reported by the webview preload, in iframe-local coordinates. */
export interface IAksRawTarget {
	readonly id: string;
	readonly rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
	readonly action: 'click' | 'focus';
	readonly name: string;
}

/** A target resolved into workbench/screen coordinates, ready to be turned into a hint. */
export interface IAksWebviewTarget {
	readonly id: string;
	readonly rect: DOMRect;
	readonly action: 'click' | 'focus';
	readonly name: string;
	readonly activate: () => void;
}

/**
 * The aks-facing surface of a webview. Implemented by the upstream
 * `WebviewElement`; declared here so aks-navigation never has to import it.
 */
export interface IAksWebview {
	readonly element: HTMLIFrameElement | undefined;
	readonly hasAksInputFocus: boolean;
	isActiveElement(): boolean;
	getAksTargets(): IAksWebviewTarget[];
	scrollAksWebview(deltaY: number): void;
	requestAksTargets(): void;
	blurAksWebview(): void;
}

/** All live webviews that participate in aks-navigation. */
export const activeAksWebviews = new Set<IAksWebview>();

/** Frames smaller than this are collapsed/hidden and cannot host visible targets. */
const MIN_VISIBLE_EDGE = 2;

/**
 * Translate iframe-local target rectangles into workbench/screen space, dropping
 * anything scrolled out of view.
 *
 * @param frame the webview's iframe, used for its position and viewport size.
 * @param cached targets most recently reported by the preload script.
 * @param activate invoked when a hint is triggered for a resolved target.
 */
export function resolveAksTargets(
	frame: HTMLIFrameElement | undefined,
	cached: readonly IAksRawTarget[],
	activate: (target: IAksRawTarget) => void
): IAksWebviewTarget[] {
	if (!frame) {
		return [];
	}

	const frameRect = frame.getBoundingClientRect();
	if (frameRect.width < MIN_VISIBLE_EDGE || frameRect.height < MIN_VISIBLE_EDGE
		|| frameRect.bottom <= 0 || frameRect.right <= 0) {
		return [];
	}

	const view = frame.ownerDocument?.defaultView ?? window;
	const vw = view.innerWidth || 0;
	const vh = view.innerHeight || 0;
	if (frameRect.left >= vw || frameRect.top >= vh) {
		return [];
	}

	const results: IAksWebviewTarget[] = [];
	for (const target of cached) {
		const left = frameRect.left + target.rect.left;
		const top = frameRect.top + target.rect.top;
		const width = target.rect.width;
		const height = target.rect.height;
		const right = left + width;
		const bottom = top + height;

		// Skip targets the iframe has scrolled out of view.
		if (right <= frameRect.left || bottom <= frameRect.top
			|| left >= frameRect.right || top >= frameRect.bottom) {
			continue;
		}

		results.push({
			id: target.id,
			rect: toDomRect(left, top, width, height),
			action: target.action,
			name: target.name,
			activate: () => activate(target),
		});
	}
	return results;
}

function toDomRect(left: number, top: number, width: number, height: number): DOMRect {
	return {
		left, top, width, height,
		right: left + width,
		bottom: top + height,
		x: left,
		y: top,
		toJSON: () => ({}),
	} as DOMRect;
}
