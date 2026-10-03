/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * aks-navigation for VS Code - workbench contribution entry.
 *
 * Registered as a core workbench contribution (not a sandboxed extension) so the
 * hint engine has full DOM reach and real focus detection through
 * `document.activeElement`. That is what lets `f` behave correctly inside text
 * files and lets hints target Settings widgets, extension action buttons and
 * every other control in the workbench.
 */

import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IWorkbenchContributionsRegistry, Extensions as WorkbenchExtensions } from '../../../common/contributions.js';
import { LifecyclePhase } from '../../../services/lifecycle/common/lifecycle.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { aks_navigation_controller } from './controller.js';
import { EditorMotionsImpl } from './motions.js';
import './config.js';

class aks_navigation_contribution extends Disposable {
	static readonly ID = 'workbench.contrib.aks-navigation';

	private controller: aks_navigation_controller | null = null;

	constructor(
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
	) {
		super();
		this._register(this.configurationService.onDidChangeConfiguration(() => this.sync()));
		this.sync();
	}

	private sync(): void {
		const enabled = this.configurationService.getValue<boolean>('aks-navigation.enabled');
		if (enabled && !this.controller) {
			const motions = this.instantiationService.createInstance(EditorMotionsImpl);
			this.controller = this.instantiationService.createInstance(aks_navigation_controller, motions);
		} else if (!enabled && this.controller) {
			this.controller.dispose();
			this.controller = null;
		}
	}

	override dispose(): void {
		this.controller?.dispose();
		this.controller = null;
		super.dispose();
	}
}

Registry.as<IWorkbenchContributionsRegistry>(WorkbenchExtensions.Workbench).registerWorkbenchContribution(aks_navigation_contribution, LifecyclePhase.Restored);
