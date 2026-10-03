import { Show } from "solid-js"
import type { Component } from "solid-js"
import { DialogProvider } from "@aks-copilot/ui/context/dialog"
import { CodeComponentProvider } from "@aks-copilot/ui/context/code"
import { DiffComponentProvider } from "@aks-copilot/ui/context/diff"
import { FileComponentProvider } from "@aks-copilot/ui/context/file"
import { MarkedProvider } from "@aks-copilot/ui/context/marked"
import { Code } from "@aks-copilot/ui/code"
import { Diff } from "@aks-copilot/ui/diff"
import { File } from "@aks-copilot/ui/file"
import { IconButton } from "@aks-copilot/ui/icon-button"
import { Button } from "@aks-copilot/ui/button"
import { Spinner } from "@aks-copilot/ui/spinner"
import { ThemeProvider } from "@aks-copilot/ui/theme"
import { Toast } from "@aks-copilot/ui/toast"
import { FullScreenDiffView } from "./FullScreenDiffView"
import { LanguageProvider } from "../src/context/language"
import { ServerProvider, useServer } from "../src/context/server"
import { ConfigProvider } from "../src/context/config"
import { ProviderProvider } from "../src/context/provider"
import { VSCodeProvider } from "../src/context/vscode"
import { DiffViewerNotice as DiffViewerNoticeBanner } from "./DiffViewerNotice"
import { DiffPickerHeader } from "./DiffPickerHeader"
import { BaseBranchPicker } from "./BaseBranchPicker"
import { SpeechToTextPrewarm } from "../src/components/speech-to-text/SpeechToTextPrewarm"
import { SpeechToTextModelsProvider } from "../src/context/speech-to-text-models"
import { createDiffViewerController } from "./diff-viewer/controller"
import { post } from "./diff-viewer/state"

const DiffViewerContent: Component = () => {
  const {
    availableSources,
    currentSourceId,
    selectSource,
    isWorkspaceSource,
    branches,
    branchesLoading,
    defaultBranch,
    autoBase,
    currentBase,
    isAuto,
    currentBranch,
    onBaseBranchSelect,
    target,
    prLoading,
    prSnapshot,
    togglePRMode,
    prMode,
    noticeText,
    prError,
    activeDiffs,
    activeLoading,
    activeLoadingFiles,
    requestDiffFile,
    context,
    remote,
    threads,
    focus,
    comments,
    setComments,
    markdown,
    setMarkdown,
    diffStyle,
    setDiffStyle,
    setSavedDiffStyle,
    initialFile,
    markReverting,
    reverting,
    capabilities,
    forms,
    t,
  } = createDiffViewerController()

  return (
    <>
      <Show when={availableSources().length > 0}>
        <DiffPickerHeader
          descriptors={availableSources()}
          currentId={currentSourceId()}
          onSelect={selectSource}
          accessory={
            <div class="diff-pr-controls">
              <Show when={isWorkspaceSource() && !prMode()}>
                <BaseBranchPicker
                  branches={branches()}
                  loading={branchesLoading()}
                  defaultBranch={defaultBranch()}
                  autoBase={autoBase()}
                  currentBase={currentBase()}
                  isAuto={isAuto()}
                  currentBranch={currentBranch()}
                  onSelect={onBaseBranchSelect}
                />
              </Show>
              <Show when={target()}>
                {(pr) => (
                  <Show when={isWorkspaceSource()}>
                    <span class="diff-pr-context" title={pr().prUrl}>
                      {t("diffViewer.comment.prContext", { number: pr().prNumber })}
                    </span>
                    <IconButton
                      icon="external-link"
                      size="small"
                      variant="ghost"
                      label={t("diffViewer.comment.openPR")}
                      onClick={() => post({ type: "openExternal", url: pr().prUrl })}
                    />
                    <Button
                      size="small"
                      variant={prMode() ? "primary" : "secondary"}
                      disabled={prLoading() && !prSnapshot()}
                      onClick={togglePRMode}
                    >
                      <Show when={prLoading()}>
                        <Spinner />
                      </Show>
                      {prMode() ? t("diffViewer.comment.localChanges") : t("diffViewer.comment.prChanges")}
                    </Button>
                  </Show>
                )}
              </Show>
            </div>
          }
        />
      </Show>
      <DiffViewerNoticeBanner text={noticeText()} role="status" />
      <DiffViewerNoticeBanner text={prError()} role="alert" />
      <FullScreenDiffView
        diffs={activeDiffs()}
        loading={activeLoading()}
        loadingFiles={activeLoadingFiles()}
        onRequestDiff={prMode() ? undefined : requestDiffFile}
        sessionKey={`${context()}\0${currentSourceId() ?? "local"}\0${prMode() ? "pr" : "local"}`}
        worktreeId="diff"
        remoteComments={remote()}
        remoteTarget={(comment) => (threads().includes(comment.threadId) ? target() : undefined)}
        applySuggestions={false}
        focusedComment={focus()}
        comments={comments()}
        onCommentsChange={setComments}
        onSendAll={() => {}}
        commentForm={forms.mount}
        commentsGithub={forms.github}
        diffStyle={diffStyle()}
        onDiffStyleChange={(style) => {
          setDiffStyle(style)
          setSavedDiffStyle(style)
          post({ type: "diffViewer.setDiffStyle", style })
        }}
        markdownRender={markdown()}
        onMarkdownRenderChange={(render) => {
          setMarkdown(render)
          post({ type: "diffViewer.setMarkdownRender", render })
        }}
        onOpenFile={(relativePath, line) => {
          post({ type: "openFile", filePath: relativePath, line })
        }}
        initialFile={initialFile()}
        onRevertFile={(file) => {
          markReverting(file, true)
          post({ type: "diffViewer.revertFile", file })
        }}
        revertingFiles={reverting()}
        canRevert={!prMode() && (capabilities()?.revert ?? true)}
        canComment={capabilities()?.comments ?? true}
        onClose={() => {
          post({ type: "diffViewer.close" })
        }}
      />
    </>
  )
}

const DiffViewerShell: Component = () => {
  const server = useServer()

  return (
    <LanguageProvider vscodeLanguage={server.vscodeLanguage} languageOverride={server.languageOverride}>
      <DiffComponentProvider component={Diff}>
        <CodeComponentProvider component={Code}>
          <FileComponentProvider component={File}>
            <MarkedProvider>
              <DiffViewerContent />
            </MarkedProvider>
          </FileComponentProvider>
        </CodeComponentProvider>
      </DiffComponentProvider>
    </LanguageProvider>
  )
}

export const DiffViewerApp: Component = () => {
  return (
    <ThemeProvider defaultTheme="aks-copilot-vscode">
      <DialogProvider>
        <VSCodeProvider>
          <ServerProvider>
            <ProviderProvider>
              <ConfigProvider>
                <SpeechToTextModelsProvider>
                  <SpeechToTextPrewarm />
                  <DiffViewerShell />
                </SpeechToTextModelsProvider>
              </ConfigProvider>
            </ProviderProvider>
          </ServerProvider>
        </VSCodeProvider>
      </DialogProvider>
      <Toast.Region />
    </ThemeProvider>
  )
}
