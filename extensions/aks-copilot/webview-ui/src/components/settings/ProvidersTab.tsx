import { Component } from "solid-js"

import { useProvidersTab } from "./providers-tab/use-providers-tab"
import { GatewayCard } from "./providers-tab/gateway-card"
import { ConnectedProviders } from "./providers-tab/connected-providers"
import { PopularProviders } from "./providers-tab/popular-providers"
import { DisabledProviders } from "./providers-tab/disabled-providers"

const ProvidersTab: Component = () => {
  const ctx = useProvidersTab()
  return (
    <div>
      <GatewayCard ctx={ctx} />
      <ConnectedProviders ctx={ctx} />
      <PopularProviders ctx={ctx} />
      <DisabledProviders ctx={ctx} />
    </div>
  )
}

export default ProvidersTab
