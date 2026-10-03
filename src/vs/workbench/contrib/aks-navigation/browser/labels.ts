/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * Prefix-free hint labels, SurfingKeys-compatible ordering (shortest first,
 * expanding the last leaf so the common single-letter labels stay on the most
 * frequently used targets).
 */

export const DEFAULT_ALPHABET = 'asdfghjkl';

export function generateLabels(alphabet: string, count: number): string[] {
	if (count <= 0) {
		return [];
	}
	const chars = alphabet.length >= 2 ? alphabet.split('') : DEFAULT_ALPHABET.split('');
	const leaves = [...chars];
	while (leaves.length < count) {
		let shortest = Infinity;
		for (const leaf of leaves) {
			shortest = Math.min(shortest, leaf.length);
		}
		let expandAt = 0;
		for (let i = 0; i < leaves.length; i++) {
			if (leaves[i].length === shortest) {
				expandAt = i;
			}
		}
		const prefix = leaves.splice(expandAt, 1)[0];
		const expanded = chars.map(c => prefix + c);
		leaves.splice(expandAt, 0, ...expanded);
	}
	const ranked = leaves
		.map((label, order) => ({ label, order }))
		.sort((a, b) => a.label.length - b.label.length || a.order - b.order);
	return ranked.slice(0, count).map(entry => entry.label);
}

/** Split a label into the already-typed prefix and the remaining suffix. */
export function splitLabel(label: string, typed: string): { matched: string; rest: string } {
	return { matched: label.slice(0, typed.length), rest: label.slice(typed.length) };
}
