/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Registry } from '../../../../platform/registry/common/platform.js';
import { Extensions as ConfigurationExtensions, IConfigurationNode, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';

export const CONFIG_SECTION = 'aks-navigation';

export interface aks_navigation_config {
	enabled: boolean;
	alphabet: string;
	chipPlacement: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
	autoDetectTextEdit: boolean;
}

export const configuration: IConfigurationNode = {
	id: 'aks-navigation',
	order: 100,
	title: 'aks-navigation',
	type: 'object',
	properties: {
		'aks-navigation.enabled': {
			type: 'boolean',
			default: true,
			markdownDescription: 'Enable aks-navigation keyboard hints, motions and navigation.'
		},
		'aks-navigation.alphabet': {
			type: 'string',
			default: 'asdfghjkl',
			markdownDescription: 'Characters used to build prefix-free hint labels.'
		},
		'aks-navigation.chipPlacement': {
			type: 'string',
			enum: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
			default: 'top-left',
			markdownDescription: 'Where each hint chip is anchored on its element.'
		},
		'aks-navigation.autoDetectTextEdit': {
			type: 'boolean',
			default: true,
			markdownDescription: 'Automatically leave normal mode (keys type as usual) when a text field is focused. `Escape` always returns to normal mode.'
		}
	}
};

export function readConfig<T extends keyof aks_navigation_config>(service: { getValue<T2>(key: string): T2 }, key: T): aks_navigation_config[T] {
	return service.getValue<aks_navigation_config[T]>(key as string);
}

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration(configuration);
