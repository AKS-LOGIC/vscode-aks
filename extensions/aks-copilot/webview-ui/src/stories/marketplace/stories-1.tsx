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
import { MOCK_AGENTS, MOCK_MCPS, MOCK_SKILLS } from "./helpers-1"
import { MOCK_PLUGINS, PARTIAL_INSTALLED_MIXED, RELEVANCE, noop, EMPTY_METADATA, PARTIAL_INSTALLED_SKILLS, PARTIAL_INSTALLED_MCPS, PARTIAL_INSTALLED_AGENTS } from "./helpers-2"
type Story = StoryObj


// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export const MixedListWithItems: Story = {
  name: "Mixed list — categories and installed items",
  render: () => (
    <StoryProviders>
      <div style={{ "max-height": "700px", overflow: "auto", padding: "12px" }}>
        <MarketplaceListView
          items={[...MOCK_AGENTS, ...MOCK_MCPS, ...MOCK_SKILLS, ...MOCK_PLUGINS]}
          metadata={PARTIAL_INSTALLED_MIXED}
          relevance={RELEVANCE}
          fetching={false}
          searchPlaceholder="Search marketplace..."
          emptyMessage="No items found"
          relevantEmptyMessage="No relevant marketplace items found for this workspace."
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const RelevantItems: Story = {
  name: "Mixed list — relevant to workspace",
  render: () => (
    <StoryProviders>
      <div style={{ "max-height": "700px", overflow: "auto", padding: "12px" }}>
        <MarketplaceListView
          items={[...MOCK_AGENTS, ...MOCK_MCPS, ...MOCK_SKILLS, ...MOCK_PLUGINS]}
          metadata={PARTIAL_INSTALLED_MIXED}
          relevance={RELEVANCE}
          fetching={false}
          searchPlaceholder="Search marketplace..."
          emptyMessage="No items found"
          relevantEmptyMessage="No relevant marketplace items found for this workspace."
          initialRelevant
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const EmptyList: Story = {
  name: "Mixed list — empty state",
  render: () => (
    <StoryProviders>
      <div style={{ "max-height": "400px", overflow: "auto", padding: "12px" }}>
        <MarketplaceListView
          items={[]}
          metadata={EMPTY_METADATA}
          relevance={{}}
          fetching={false}
          searchPlaceholder="Search marketplace..."
          emptyMessage="No items found"
          relevantEmptyMessage="No relevant marketplace items found for this workspace."
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const SingleSkillCard: Story = {
  name: "ItemCard — single skill not installed",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard
          item={MOCK_SKILLS[0]}
          metadata={EMPTY_METADATA}
          displayName={MOCK_SKILLS[0].displayName}
          linkUrl={MOCK_SKILLS[0].githubUrl}
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const InstalledSkillCard: Story = {
  name: "ItemCard — installed skill",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard
          item={MOCK_SKILLS[0]}
          metadata={PARTIAL_INSTALLED_SKILLS}
          displayName={MOCK_SKILLS[0].displayName}
          linkUrl={MOCK_SKILLS[0].githubUrl}
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// MCP Stories
// ---------------------------------------------------------------------------

export const SingleMcpCard: Story = {
  name: "ItemCard — single MCP not installed",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard
          item={MOCK_MCPS[0]}
          metadata={EMPTY_METADATA}
          linkUrl={MOCK_MCPS[0].url}
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const InstalledMcpCard: Story = {
  name: "ItemCard — installed MCP",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard
          item={MOCK_MCPS[0]}
          metadata={PARTIAL_INSTALLED_MCPS}
          linkUrl={MOCK_MCPS[0].url}
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const InstallMcpModal: Story = {
  name: "InstallModal — MCP explanation and destination",
  render: () => (
    <StoryProviders>
      <MarketplaceSessionProvider>
        <div style={{ "max-height": "700px", overflow: "auto", padding: "12px" }}>
          <InstallModal item={MOCK_MCPS[0]} onClose={noop} onInstallResult={noop} />
        </div>
      </MarketplaceSessionProvider>
    </StoryProviders>
  ),
}

// ---------------------------------------------------------------------------
// Mode Stories
// ---------------------------------------------------------------------------

export const SingleAgentCard: Story = {
  name: "ItemCard — single agent not installed",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard item={MOCK_AGENTS[0]} metadata={EMPTY_METADATA} onInstall={noop} onRemove={noop} />
      </div>
    </StoryProviders>
  ),
}

export const InstalledAgentCard: Story = {
  name: "ItemCard — installed agent",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard item={MOCK_AGENTS[0]} metadata={PARTIAL_INSTALLED_AGENTS} onInstall={noop} onRemove={noop} />
      </div>
    </StoryProviders>
  ),
}

export const SinglePluginCard: Story = {
  name: "ItemCard — single plugin not installed",
  render: () => (
    <StoryProviders>
      <div style={{ width: "420px", padding: "12px" }}>
        <ItemCard
          item={MOCK_PLUGINS[0]}
          metadata={EMPTY_METADATA}
          linkUrl={MOCK_PLUGINS[0].url}
          onInstall={noop}
          onRemove={noop}
        />
      </div>
    </StoryProviders>
  ),
}

export const InstallPluginModal: Story = {
  name: "InstallModal — plugin permission warning and destination",
  render: () => (
    <StoryProviders>
      <MarketplaceSessionProvider>
        <div style={{ "max-height": "700px", overflow: "auto", padding: "12px" }}>
          <InstallModal item={MOCK_PLUGINS[0]} onClose={noop} onInstallResult={noop} />
        </div>
      </MarketplaceSessionProvider>
    </StoryProviders>
  ),
}