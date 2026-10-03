import { dict as en } from "./en"

type Keys = keyof typeof en

import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/zh/00-session"
import { part01 } from "./parts/zh/01-task"
import { part02 } from "./parts/zh/02-sidebar"
import { part03 } from "./parts/zh/03-session"
import { part04 } from "./parts/zh/04-settings"
import { part05 } from "./parts/zh/05-settings"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "连接 Anaconda Desktop",
  "provider.anaconda.title.manage": "管理 Anaconda Desktop",
  "provider.anaconda.status.checking": "正在检查 Anaconda Desktop…",
  "provider.anaconda.status.opening": "正在打开 Anaconda Desktop…",
  "provider.anaconda.status.syncing": "正在刷新提供商模型…",
  "provider.anaconda.status.ready": "准备连接",
  "provider.anaconda.status.waiting": "正在等待 Desktop",
  "provider.anaconda.status.attention": "需要处理",
  "provider.anaconda.status.unavailable": "不可用",
  "provider.anaconda.state.unsupported": "{{platform}} 不支持 Anaconda Desktop。",
  "provider.anaconda.state.notInstalled":
    "请在此设备上安装 Anaconda Desktop，然后返回此处。aks_copilot 不会为你运行安装程序。",
  "provider.anaconda.state.notRunning": "请打开 Anaconda Desktop，完成设置并登录，然后选择“再次检查”。",
  "provider.anaconda.state.invalidConfig":
    "Anaconda Desktop 设置不完整。请打开 Desktop，完成设置，并在需要时重新启动它。",
  "provider.anaconda.state.signedOut": "请打开 Anaconda Desktop 并登录，然后再连接 aks_copilot。",
  "provider.anaconda.state.unauthorized":
    "aks_copilot 无法访问 Anaconda Desktop。请打开 Desktop，重新登录，并在需要时重新启动它。",
  "provider.anaconda.state.unavailable": "Anaconda Desktop 尚未响应。请打开它并等待应用程序完成启动。",
  "provider.anaconda.state.noModel":
    "请在 Anaconda Desktop 中下载一个文本生成模型。请尽可能选择支持工具调用的模型，然后启动其服务器。",
  "provider.anaconda.state.noServer_one":
    "有 1 个已下载的文本生成模型可用。请在 Anaconda Desktop 中启动一个模型服务器。强烈建议使用支持工具调用的模型。",
  "provider.anaconda.state.noServer_other":
    "有 {{count}} 个已下载的文本生成模型可用。请在 Anaconda Desktop 中启动一个模型服务器。强烈建议使用支持工具调用的模型。",
  "provider.anaconda.state.unhealthy":
    "当前推理服务器尚不健康。请在 Anaconda Desktop 中检查它，并在需要时重新启动服务器。",
  "provider.anaconda.state.ready": "aks_copilot 找到了一个健康的本地文本生成服务器，可以导入其当前的连接设置。",
  "provider.anaconda.server": "当前推理服务器",
  "provider.anaconda.context": "上下文窗口",
  "provider.anaconda.contextValue": "{{count}} 个 token",
  "provider.anaconda.tools": "工具调用",
  "provider.anaconda.tools.supported": "支持",
  "provider.anaconda.tools.unsupported": "未启用",
  "provider.anaconda.tools.unknown": "未知",
  "provider.anaconda.warning.title": "工具支持有限",
  "provider.anaconda.warning.description":
    "此服务器未确认支持工具调用。编码智能体的操作可能会失败或不可用。仅在你接受这些限制时才继续。",
  "provider.anaconda.action.download": "下载 Anaconda Desktop",
  "provider.anaconda.action.open": "打开 Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "再次检查",
  "provider.anaconda.action.continue": "仍然继续",
  "provider.anaconda.action.manage": "管理 / 刷新",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop 已刷新",
  "provider.anaconda.toast.refreshed.description": "当前本地服务器和模型在 aks_copilot 中已是最新。",
  "settings.providers.note.anacondaDesktop": "运行由 Anaconda Desktop 在本地提供的模型。",
  "settings.providers.tag.local": "本地",
} as const

export const dict = {
  ...part00,
  ...anacondaDesktopDict,
  ...cloudProviderDict,
  ...part01,
  ...part02,
  ...part03,
  ...part04,
  ...part05,
} satisfies Partial<Record<Keys, string>>
