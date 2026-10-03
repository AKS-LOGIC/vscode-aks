import type { PromptInputContext } from "./context"
import type { PromptInputProps } from "./types"
import { installComposerState } from "./composer-state"
import { installComposerBindings } from "./composer-bindings"
import { installComposerEffects } from "./composer-effects"
import { installWindowEvents } from "./window-events"
import { installEditMode } from "./edit-mode"
import { installMessageRestore } from "./message-restore"
import { installDraftMessages } from "./draft-messages"
import { installSubscription } from "./subscription"
import { installInputHandlers } from "./input-handlers"
import { installKeyboard } from "./keyboard"
import { installEnhanceSpeech } from "./enhance-speech"
import { installSendHelpers } from "./send-helpers"
import { installSend } from "./send"
import { installLifecycle } from "./lifecycle"

export function installPromptInput(input: PromptInputContext, props: PromptInputProps) {
  installComposerState(input, props)
  installComposerBindings(input, props)
  installComposerEffects(input, props)
  installWindowEvents(input, props)
  installEditMode(input, props)
  installMessageRestore(input, props)
  installDraftMessages(input, props)
  installSubscription(input, props)
  installInputHandlers(input, props)
  installKeyboard(input, props)
  installEnhanceSpeech(input, props)
  installSendHelpers(input, props)
  installSend(input, props)
  installLifecycle(input, props)
}
