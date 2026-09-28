/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Registry } from '../../../../platform/registry/common/platform.js';
import { Extensions as ConfigurationExtensions, IConfigurationNode, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';

export const CONFIG_SECTION = 'surfingkeys';

export interface SurfingKeysConfig {
	enabled: boolean;
	alphabet: string;
	chipPlacement: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
	autoDetectTextEdit: boolean;
}

export const configuration: IConfigurationNode = {
	id: 'surfingkeys',
	order: 100,
	title: 'SurfingKeys',
	type: 'object',
	properties: {
		'surfingkeys.enabled': {
			type: 'boolean',
			default: true,
			markdownDescription: 'Enable SurfingKeys keyboard hints, motions and navigation.'
		},
		'surfingkeys.alphabet': {
			type: 'string',
			default: 'asdfghjkl',
			markdownDescription: 'Characters used to build prefix-free hint labels.'
		},
		'surfingkeys.chipPlacement': {
			type: 'string',
			enum: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
			default: 'top-left',
			markdownDescription: 'Where each hint chip is anchored on its element.'
		},
		'surfingkeys.autoDetectTextEdit': {
			type: 'boolean',
			default: true,
			markdownDescription: 'Automatically leave normal mode (keys type as usual) when a text field is focused. `Escape` always returns to normal mode.'
		}
	}
};

export function readConfig<T extends keyof SurfingKeysConfig>(service: { getValue<T2>(key: string): T2 }, key: T): SurfingKeysConfig[T] {
	return service.getValue<SurfingKeysConfig[T]>(key as string);
}

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration(configuration);
