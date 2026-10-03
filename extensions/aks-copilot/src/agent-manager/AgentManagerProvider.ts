import type { aks_copilot_connection_service } from "../services/cli-backend"
import type { BrowserBroker } from "../services/browser-automation"
import type { GitExecutable } from "../util/git-executable"
import type { Host, Disposable } from "./host"
import { PublicApiLayer } from "./agent-manager-provider/public-api"

export class AgentManagerProvider extends PublicApiLayer implements Disposable {
  public static readonly viewType = "aks-copilot.new.AgentManagerPanel"

  constructor(
    host: Host,
    connectionService: aks_copilot_connection_service,
    binary: GitExecutable | string = "git",
    browser?: BrowserBroker,
  ) {
    super()
    this.initialize(host, connectionService, binary, browser)
  }
}
