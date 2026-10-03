import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/ru/00-session"
import { part01 } from "./parts/ru/01-task"
import { part02 } from "./parts/ru/02-sidebar"
import { part03 } from "./parts/ru/03-session"
import { part04 } from "./parts/ru/04-settings"
import { part05 } from "./parts/ru/05-settings"
import { part06 } from "./parts/ru/06-chat"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Подключить Anaconda Desktop",
  "provider.anaconda.title.manage": "Управление Anaconda Desktop",
  "provider.anaconda.status.checking": "Проверка Anaconda Desktop...",
  "provider.anaconda.status.opening": "Открытие Anaconda Desktop...",
  "provider.anaconda.status.syncing": "Обновление моделей провайдера...",
  "provider.anaconda.status.ready": "Готово к подключению",
  "provider.anaconda.status.waiting": "Ожидание Desktop",
  "provider.anaconda.status.attention": "Требуется внимание",
  "provider.anaconda.status.unavailable": "Недоступно",
  "provider.anaconda.state.unsupported": "Anaconda Desktop не поддерживается на {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "Установите Anaconda Desktop на этом компьютере, затем вернитесь сюда. aks_copilot не запускает установщик за вас.",
  "provider.anaconda.state.notRunning":
    "Откройте Anaconda Desktop, завершите настройку и войдите в систему, затем выберите «Проверить снова».",
  "provider.anaconda.state.invalidConfig":
    "Настройка Anaconda Desktop не завершена. Откройте Desktop, завершите настройку и при необходимости перезапустите его.",
  "provider.anaconda.state.signedOut": "Откройте Anaconda Desktop и войдите в систему перед подключением aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot не удалось получить доступ к Anaconda Desktop. Откройте Desktop, войдите снова и при необходимости перезапустите его.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop пока не отвечает. Откройте его и дождитесь завершения запуска приложения.",
  "provider.anaconda.state.noModel":
    "В Anaconda Desktop загрузите модель генерации текста. По возможности выберите модель с поддержкой вызова инструментов, затем запустите её сервер.",
  "provider.anaconda.state.noServer_one":
    "Доступна 1 загруженная модель генерации текста. Запустите сервер модели в Anaconda Desktop. Настоятельно рекомендуется использовать модели с поддержкой вызова инструментов.",
  "provider.anaconda.state.noServer_other":
    "Доступно загруженных моделей генерации текста: {{count}}. Запустите сервер модели в Anaconda Desktop. Настоятельно рекомендуется использовать модели с поддержкой вызова инструментов.",
  "provider.anaconda.state.unhealthy":
    "Активный сервер вывода пока не работает исправно. Проверьте его в Anaconda Desktop и при необходимости перезапустите сервер.",
  "provider.anaconda.state.ready":
    "aks_copilot обнаружил исправный локальный сервер генерации текста и может импортировать его текущие настройки подключения.",
  "provider.anaconda.server": "Активный сервер вывода",
  "provider.anaconda.context": "Контекстное окно",
  "provider.anaconda.contextValue": "{{count}} токенов",
  "provider.anaconda.tools": "Вызов инструментов",
  "provider.anaconda.tools.supported": "Поддерживается",
  "provider.anaconda.tools.unsupported": "Не включено",
  "provider.anaconda.tools.unknown": "Неизвестно",
  "provider.anaconda.warning.title": "Поддержка инструментов ограничена",
  "provider.anaconda.warning.description":
    "Этот сервер не подтверждает вызов инструментов. Действия агента-программиста могут завершаться сбоем или быть недоступными. Продолжайте только если вы принимаете эти ограничения.",
  "provider.anaconda.action.download": "Скачать Anaconda Desktop",
  "provider.anaconda.action.open": "Открыть Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "Проверить снова",
  "provider.anaconda.action.continue": "Всё равно продолжить",
  "provider.anaconda.action.manage": "Управление / Обновить",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop обновлён",
  "provider.anaconda.toast.refreshed.description": "Активный локальный сервер и модели актуальны в aks_copilot.",
  "settings.providers.note.anacondaDesktop": "Запустите модель, обслуживаемую локально через Anaconda Desktop.",
  "settings.providers.tag.local": "Локально",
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
  ...part06,
}
