/** @jsxImportSource solid-js */
/**
 * Stories for Marketplace components.
 *
 * Renders MarketplaceListView and ItemCard directly with mock data
 * so no API requests are made.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders } from "./StoryProviders"
import { MarketplaceListView } from "../components/marketplace/MarketplaceListView"
import { ItemCard } from "../components/marketplace/ItemCard"
import { InstallModal } from "../components/marketplace/InstallModal"
import { MarketplaceSessionProvider } from "../context/marketplace-session"
import type {
  SkillMarketplaceItem,
  McpMarketplaceItem,
  AgentMarketplaceItem,
  PluginMarketplaceItem,
  MarketplaceInstalledMetadata,
} from "../types/marketplace"
import "../components/marketplace/marketplace.css"


const meta: Meta = {
  title: "Marketplace",
  parameters: { layout: "fullscreen" },
}
export default meta
export { MixedListWithItems, RelevantItems, EmptyList, SingleSkillCard, InstalledSkillCard, SingleMcpCard, InstalledMcpCard, InstallMcpModal, SingleAgentCard, InstalledAgentCard, SinglePluginCard, InstallPluginModal } from "./marketplace/stories-1"
