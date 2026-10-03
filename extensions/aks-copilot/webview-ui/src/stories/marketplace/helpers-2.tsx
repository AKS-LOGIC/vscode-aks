/** @jsxImportSource solid-js */
/**
 * Stories for Marketplace components.
 *
 * Renders MarketplaceListView and ItemCard directly with mock data
 * so no API requests are made.
 */

import type { Meta, StoryObj } from "storybook-solidjs-vite"
import { StoryProviders } from "../StoryProviders"
import { MarketplaceListView } from "../../components/marketplace/MarketplaceListView"
import { ItemCard } from "../../components/marketplace/ItemCard"
import { InstallModal } from "../../components/marketplace/InstallModal"
import { MarketplaceSessionProvider } from "../../context/marketplace-session"
import type {
  SkillMarketplaceItem,
  McpMarketplaceItem,
  AgentMarketplaceItem,
  PluginMarketplaceItem,
  MarketplaceInstalledMetadata,
} from "../../types/marketplace"
import "../../components/marketplace/marketplace.css"


export const MOCK_PLUGINS: PluginMarketplaceItem[] = [
  {
    type: "plugin",
    id: "@acme/aks-copilot-deploy",
    name: "Deploy Toolkit",
    description: "Adds deployment commands and cloud provider integrations to aks_copilot.",
    url: "https://github.com/acme/aks-copilot-deploy",
    content: "@acme/aks-copilot-deploy",
    author: "Acme",
    category: "devops",
  },
]

export const EMPTY_METADATA: MarketplaceInstalledMetadata = { project: {}, global: {} }
export const RELEVANCE = {
  "agent:architect": { filename: ["*.architecture.md"] },
  "mcp:github-mcp": { vscodeExtension: ["github.vscode-pull-request-github"] },
}

export const PARTIAL_INSTALLED_SKILLS: MarketplaceInstalledMetadata = {
  project: { "skill:nextjs-developer": { type: "skill" } },
  global: { "skill:python-data-science": { type: "skill" } },
}

export const PARTIAL_INSTALLED_MCPS: MarketplaceInstalledMetadata = {
  project: { "mcp:github-mcp": { type: "mcp" } },
  global: { "mcp:postgres-mcp": { type: "mcp" } },
}

export const PARTIAL_INSTALLED_AGENTS: MarketplaceInstalledMetadata = {
  project: { "agent:architect": { type: "agent" } },
  global: { "agent:reviewer": { type: "agent" } },
}

export const PARTIAL_INSTALLED_MIXED: MarketplaceInstalledMetadata = {
  project: {
    "agent:architect": { type: "agent" },
    "mcp:github-mcp": { type: "mcp" },
  },
  global: { "skill:python-data-science": { type: "skill" } },
}

export const noop = () => {}