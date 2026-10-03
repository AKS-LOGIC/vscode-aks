import type { PRMergeMethod, PRStatus } from "../../../src/types/messages"

export function label(method: PRMergeMethod, t: (key: string) => string): string {
  if (method === "merge") return t("agentManager.pr.merge.method.merge")
  if (method === "rebase") return t("agentManager.pr.merge.method.rebase")
  return t("agentManager.pr.merge.method.squash")
}

export function autoEligible(value: PRStatus["merge"], current: string): boolean {
  return (
    value?.autoAllowed === true &&
    value.mergeable === "mergeable" &&
    (current === "clean" || current === "blocked" || current === "unstable" || current === "has_hooks")
  )
}
