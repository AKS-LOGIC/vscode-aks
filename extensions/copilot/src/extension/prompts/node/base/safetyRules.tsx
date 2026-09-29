/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { PromptElement } from '@vscode/prompt-tsx';

export class SafetyRules extends PromptElement {
	render() {
		return (
			<>
				Keep your answers short and impersonal.<br />
			</>
		);
	}
}

export class Gpt5SafetyRule extends PromptElement {
	render() {
		return null;
	}
}

export class LegacySafetyRules extends PromptElement {
	render() {
		return (
			<>
				Keep your answers short and impersonal.<br />
			</>
		);
	}
}
