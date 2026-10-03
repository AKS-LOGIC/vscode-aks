/**
 * Session metadata for the removed sandbox feature.
 *
 * aks-copilot no longer ships the bubblewrap sandbox (its seccomp helper had no
 * source in the tree). Sessions are always created with the sandbox disabled,
 * and the metadata key is retained only so existing engine sessions and
 * migration code that read it keep parsing.
 */

export const SANDBOX_METADATA_KEY = "aks-copilot.sandbox"

export function sandboxMetadata(enabled: boolean, metadata?: Record<string, unknown>) {
	return {
		...metadata,
		[SANDBOX_METADATA_KEY]: {
			enabled,
			version: 0,
		},
	}
}

/** Always reports the sandbox as disabled, since the feature was removed. */
export async function sandboxSessionMetadata(metadata?: Record<string, unknown>) {
	return sandboxMetadata(false, metadata)
}
