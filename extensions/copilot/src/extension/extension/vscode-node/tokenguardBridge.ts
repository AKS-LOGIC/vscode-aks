/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as path from 'path';
import { ExtensionContext } from 'vscode';

let tokenguardModule: { activate?: (context: ExtensionContext) => Promise<unknown> | unknown; deactivate?: () => Promise<unknown> | unknown } | null = null;

export async function activateTokenGuard(context: ExtensionContext): Promise<void> {
	try {
		const candidates = [
			path.join(context.extensionPath, 'tokenguard', 'extension.js'),
			path.join(__dirname, '..', '..', '..', '..', 'tokenguard', 'extension.js'),
			path.join(__dirname, 'tokenguard', 'extension.js'),
		];
		let foundPath: string | undefined;
		const fs = require('fs');
		for (const candidate of candidates) {
			if (fs.existsSync(candidate)) {
				foundPath = candidate;
				break;
			}
		}

		if (!foundPath) {
			console.warn('[AKS Agent] TokenGuard module not found in extension search paths');
			return;
		}

		tokenguardModule = require(foundPath);
		if (tokenguardModule && typeof tokenguardModule.activate === 'function') {
			await tokenguardModule.activate(context);
			console.log('[AKS Agent] TokenGuard integrated and activated successfully');
		}
	} catch (err) {
		console.error('[AKS Agent] Failed to activate TokenGuard:', err);
	}
}

export async function deactivateTokenGuard(): Promise<void> {
	try {
		if (tokenguardModule && typeof tokenguardModule.deactivate === 'function') {
			await tokenguardModule.deactivate();
		}
	} catch (err) {
		console.error('[AKS Agent] Failed to deactivate TokenGuard:', err);
	} finally {
		tokenguardModule = null;
	}
}
