/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { IWorkbenchEnvironmentService } from '../../environment/common/environmentService.js';

/**
 * Determines if experiment properties will be set on telemetry events.
 * When true, TelemetryService should buffer events until setExperimentProperty is called.
 *
 * AKS fork: experimentation against the Microsoft Treatment Assignment Service is
 * permanently disabled. No experiment client is ever created and no network request is
 * ever issued, regardless of configuration or product.json contents.
 */
export function experimentsEnabled(
	_configurationService: IConfigurationService,
	_productService: IProductService,
	_environmentService: IWorkbenchEnvironmentService
): boolean {
	return false;
}
