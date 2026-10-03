import { Component, Show } from "solid-js"

import { IndexingTabContent } from "./indexing-tab/indexing-tab-content"
import { useIndexingTab } from "./indexing-tab/use-indexing-tab"

const IndexingTab: Component = () => {
  const ctx = useIndexingTab()
  return (
    <Show when={ctx.scope()} keyed>
      {() => <IndexingTabContent ctx={ctx} />}
    </Show>
  )
}

export default IndexingTab
