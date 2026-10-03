

/**
 * Fixed SSH command injected by {@link nonInteractiveEnv} when the user has
 * not already configured their own. Exported so callers can check whether a
 * `GIT_SSH_COMMAND` originated from aks_copilot (safe) or was inherited from the
 * parent process (untrusted).
 */
export const KILO_NON_INTERACTIVE_SSH_COMMAND = "ssh -o BatchMode=yes"

/**
 * Build environment variables that prevent git and SSH from opening interactive
 * prompts. Used for background operations (e.g. periodic fetch) so users with
 * SSH keys that require passphrase confirmation are not bombarded with dialogs.
 *
 * Returns a full `process.env` overlay suitable for `simple-git.env()` or
 * `child_process.spawn`. `GIT_SSH_COMMAND` is only overridden when the user
 * hasn't already configured their own.
 */
export function nonInteractiveEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_TERMINAL_PROMPT: "0",
  }
  if (!process.env.GIT_SSH_COMMAND) {
    env.GIT_SSH_COMMAND = KILO_NON_INTERACTIVE_SSH_COMMAND
  }
  delete env.GIT_CONFIG_COUNT
  delete env.SSH_ASKPASS
  delete env.GIT_ASKPASS
  delete env.EDITOR
  delete env.GIT_EDITOR
  delete env.GIT_SEQUENCE_EDITOR
  delete env.PAGER
  delete env.GIT_PAGER
  delete env.GIT_SSH
  delete env.GIT_CONFIG_GLOBAL
  delete env.GIT_CONFIG_SYSTEM
  delete env.GIT_CONFIG
  delete env.GIT_PROXY_COMMAND
  delete env.GIT_EXTERNAL_DIFF
  delete env.GIT_TEMPLATE_DIR
  delete env.GIT_EXEC_PATH
  delete env.PREFIX
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_CONFIG_KEY_") || key.startsWith("GIT_CONFIG_VALUE_")) {
      delete env[key]
    }
  }
  return env
}

/**
 * True when `env.GIT_SSH_COMMAND` is the fixed value aks_copilot sets, rather than
 * an inherited one from the parent process. Use this to decide whether it's
 * safe to pass `allowUnsafeSshCommand: true` to simple-git.
 */
export function isKiloOwnedSshCommand(env: NodeJS.ProcessEnv): boolean {
  return env.GIT_SSH_COMMAND === KILO_NON_INTERACTIVE_SSH_COMMAND
}

/** Conflicting paths from `git merge-tree --write-tree --name-only` output. */
export function parseConflictPaths(output: string): string[] {
  const files: string[] = []
  for (const line of output.split(/\r?\n/).slice(1)) {
    if (!line) break
    files.push(line)
  }
  return files
}