import { BrowserBrokerBase } from "./browser-broker-base"
import { withBrowserSession } from "./browser-broker-session"
import { withBrowserControl } from "./browser-broker-control"
import { withBrowserHttp } from "./browser-broker-http"

export class BrowserBroker extends withBrowserHttp(withBrowserControl(withBrowserSession(BrowserBrokerBase))) {}

export { diagnostic } from "./browser-broker-shared"
export type {
  BrowserStatus,
  BrowserRoute,
  BrowserState,
  BrowserElement,
  BrowserInspection,
  BrowserBrokerOptions,
  BrowserContextFactory,
} from "./browser-broker-shared"
