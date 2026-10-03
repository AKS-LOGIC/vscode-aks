import { extractLines } from "../review-comments"
import {
  focusWhenConnected,
  trackText,
  type AnnotationHandlers,
  type AnnotationMeta,
} from "./shared"

export function buildDraftAnnotation(meta: AnnotationMeta, handlers: AnnotationHandlers): HTMLElement {
  const wrapper = document.createElement("div")
  wrapper.className = "am-annotation am-annotation-draft"

  if (handlers.mount) {
    wrapper.dataset.mounted = "true"
    const header = document.createElement("div")
    header.className = "am-annotation-header"
    header.textContent = handlers.labels.commentOnLine(meta.line)
    wrapper.appendChild(header)
    const host = document.createElement("div")
    host.className = "am-annotation-form"
    wrapper.appendChild(host)

    let dispose: (() => void) | undefined
    let unfocus: (() => void) | undefined
    let speechField: HTMLTextAreaElement | undefined

    const submit = () => {
      // Speech-to-text confirms with the local action. GitHub publication stays
      // on an explicit button click so a voice command cannot post by accident.
      const kilo = host.querySelector<HTMLButtonElement>('[data-action="send-kilo"], [data-action="send"]')
      if (kilo && !kilo.disabled) {
        kilo.click()
        return
      }
      const primary = host.querySelector<HTMLButtonElement>('[data-action="send-primary"]')
      if (primary && primary.dataset.destination !== "github" && !primary.disabled) {
        primary.click()
        return
      }
      const fallback = host.querySelector<HTMLButtonElement>('[data-action="submit"]')
      if (fallback && !fallback.disabled) fallback.click()
    }

    // Keep focus and speech-to-text attached to the mounted form's editor.
    const afterMount = () => {
      const field = host.querySelector<HTMLTextAreaElement>("textarea")
      if (!field) return
      unfocus?.()
      unfocus = focusWhenConnected(field)
      if (handlers.speech && field !== speechField) {
        speechField = field
        field.addEventListener("keydown", (event) => {
          if (!handlers.speech?.down(meta, event, submit)) return
          event.preventDefault()
          event.stopPropagation()
        })
        field.addEventListener("keyup", (event) => {
          if (!handlers.speech?.up(meta, event)) return
          event.preventDefault()
          event.stopPropagation()
        })
      }
      if (!handlers.speech) return
      const row = host.querySelector('[data-slot="comment-actions"]')
      const speechHost = handlers.speech.render(meta, field)
      if (speechHost && row) row.prepend(speechHost)
    }

    dispose = handlers.mount(host, meta, {
      body: meta.text ?? "",
      onBodyChange: (body) => {
        meta.text = body
      },
      onSave: (body, selected) => handlers.addComment(meta.file, meta.side, meta.line, body.trim(), selected),
      onSend: (body, selected) => handlers.sendComment(meta.file, meta.side, meta.line, body.trim(), selected),
      onGithubSuccess: () => handlers.completeRemoteDraft?.(meta),
      onCancel: handlers.cancelDraft,
      onDestination: (value) => {
        meta.destination = value
        handlers.onDestination?.(value)
      },
    })
    afterMount()

    handlers.track?.(meta, wrapper, () => {
      unfocus?.()
      dispose?.()
      dispose = undefined
    })
    return wrapper
  }

  // Fallback native composer for surfaces without a mounted form (for example the document panel).
  const header = document.createElement("div")
  header.className = "am-annotation-header"
  header.textContent = handlers.labels.commentOnLine(meta.line)

  const textarea = document.createElement("textarea")
  textarea.className = "am-annotation-textarea"
  textarea.rows = 3
  textarea.placeholder = handlers.labels.placeholder
  trackText(meta, textarea)

  const actions = document.createElement("div")
  actions.className = "am-annotation-actions"

  const cancelButton = document.createElement("button")
  cancelButton.className = "am-annotation-btn"
  cancelButton.textContent = handlers.labels.cancel

  const submitButton = document.createElement("button")
  submitButton.className = "am-annotation-btn am-annotation-btn-submit"
  submitButton.textContent = handlers.labels.comment

  const sendButton = document.createElement("button")
  sendButton.className = "am-annotation-btn am-annotation-btn-submit"
  sendButton.textContent = handlers.labels.send
  sendButton.title = handlers.labels.sendToChat

  const update = () => {
    const disabled = textarea.value.trim().length === 0
    submitButton.disabled = disabled
    sendButton.disabled = disabled
  }

  const speech = handlers.speech?.render(meta, textarea)
  if (speech) actions.appendChild(speech)
  actions.appendChild(cancelButton)
  actions.appendChild(submitButton)
  actions.appendChild(sendButton)
  wrapper.appendChild(header)
  wrapper.appendChild(textarea)
  wrapper.appendChild(actions)

  focusWhenConnected(textarea)
  update()

  const submit = () => {
    if (handlers.speech?.active()) return
    const text = textarea.value.trim()
    if (!text) return
    const diff = handlers.diffs.find((item) => item.file === meta.file)
    const content = meta.side === "deletions" ? (diff?.before ?? "") : (diff?.after ?? "")
    const selected = extractLines(content, meta.line, meta.endLine ?? meta.line)
    handlers.addComment(meta.file, meta.side, meta.line, text, selected)
  }

  const send = () => {
    if (handlers.speech?.active()) return
    const text = textarea.value.trim()
    if (!text) return
    const diff = handlers.diffs.find((item) => item.file === meta.file)
    const content = meta.side === "deletions" ? (diff?.before ?? "") : (diff?.after ?? "")
    const selected = extractLines(content, meta.line, meta.endLine ?? meta.line)
    handlers.sendComment(meta.file, meta.side, meta.line, text, selected)
  }

  cancelButton.addEventListener("click", (event) => {
    event.stopPropagation()
    handlers.cancelDraft()
  })

  submitButton.addEventListener("click", (event) => {
    event.stopPropagation()
    submit()
  })

  sendButton.addEventListener("click", (event) => {
    event.stopPropagation()
    send()
  })

  textarea.addEventListener("keydown", (event) => {
    if (handlers.speech?.down(meta, event, send)) {
      event.preventDefault()
      event.stopPropagation()
      return
    }
    if (event.key === "Escape") {
      event.preventDefault()
      handlers.cancelDraft()
      return
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      event.stopPropagation()
      submit()
    }
  })
  textarea.addEventListener("keyup", (event) => {
    if (!handlers.speech?.up(meta, event)) return
    event.preventDefault()
    event.stopPropagation()
  })
  textarea.addEventListener("input", update)

  return wrapper
}
