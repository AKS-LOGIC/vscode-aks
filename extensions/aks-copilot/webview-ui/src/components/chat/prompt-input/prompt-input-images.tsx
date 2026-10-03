import { PromptInputContext } from "./context"
import { PromptInputProps } from "./types"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { For, Show } from "solid-js"

export function PromptInputImages($props: { input: PromptInputContext; props: PromptInputProps }) {
  const { input, props } = $props
  return (
      <Show when={input.imageAttach.images().length > 0}>
              <div class="image-attachments">
                <For each={input.imageAttach.images()}>
                  {(img) => (
                    <div class="image-attachment">
                      <img
                        src={img.dataUrl}
                        alt={img.filename}
                        title={img.filename}
                        onClick={() =>
                          input.vscode.postMessage({ type: "previewImage", dataUrl: img.dataUrl, filename: img.filename })
                        }
                      />
                      <IconButton
                        icon="close-small"
                        variant="ghost"
                        size="small"
                        class="image-attachment-remove"
                        disabled={input.readonly()}
                        onClick={() => {
                          if (!input.readonly()) input.imageAttach.remove(img.id)
                        }}
                        aria-label="Remove image"
                      />
                    </div>
                  )}
                </For>
              </div>
            </Show>
  )
}
