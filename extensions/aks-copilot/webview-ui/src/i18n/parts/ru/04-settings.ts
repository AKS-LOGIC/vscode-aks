// aks-copilot i18n chunk for ru (5).

export const part04 = {
  "settings.autocomplete.autoTrigger.title": "Включить автоматическое встроенное дополнение",
  "settings.autocomplete.autoTrigger.description": "Автоматически показывать предложения дополнения при вводе",
  "settings.autocomplete.smartKeybinding.title": "Включить умную клавишу встроенной задачи",
  "settings.autocomplete.smartKeybinding.description": "Использовать умную клавишу для запуска встроенных задач",
  "settings.autocomplete.chatAutocomplete.title": "Включить автодополнение чата",
  "settings.autocomplete.chatAutocomplete.description": "Показывать предложения автодополнения в поле чата",
  "settings.autocomplete.modelsHint": "Чтобы выбрать модель для автодополнения, см. настройки Моделей.",
  "settings.notifications.sounds": "Звуки",
  "settings.notifications.enable.title": "Включить звуковые уведомления",
  "settings.notifications.enable.description":
    "Воспроизводить звуки при завершении сеансов, возникновении ошибки или необходимости вашего участия",
  "settings.notifications.workbench.title": "Включить уведомления VS Code",
  "settings.notifications.workbench.description":
    "Показывать уведомления VS Code, когда aks_copilot завершает задачу или требуется ваше участие",
  "settings.notifications.os.title": "Включить уведомления операционной системы",
  "settings.notifications.os.description":
    "Показывать нативные уведомления операционной системы, когда aks_copilot завершает задачу или требуется ваше участие, а VS Code неактивен.",
  "settings.notifications.testSound": "Тест",
  "settings.notifications.testOS": "Тест",
  "settings.notifications.testOS.testing": "Отправка тестового уведомления…",
  "settings.notifications.testOS.success": "Тестовое уведомление отправлено.",
  "settings.notifications.testOS.error": "Не удалось отправить тестовое уведомление",
  "settings.notifications.sound.default": "По умолчанию",
  "settings.notifications.sound.system": "Системный",
  "settings.notifications.sound.description":
    "По умолчанию для завершения, запроса вашего участия и ошибок используются разные звуки. В остальных вариантах для всех событий используется один и тот же звук.",
  "settings.experimental.share.title": "Режим обмена",
  "settings.experimental.share.description": "Поведение обмена сессиями",
  "settings.experimental.share.manual": "Вручную",
  "settings.experimental.share.auto": "Автоматически",
  "settings.experimental.share.disabled": "Отключено",
  "settings.experimental.formatter.title": "Форматтер",
  "settings.experimental.formatter.description": "Включить автоматическое форматирование кода",
  "settings.experimental.lsp.title": "LSP",
  "settings.experimental.lsp.description": "Включить интеграцию протокола языкового сервера",
  "settings.experimental.batch.title": "Пакетный инструмент",
  "settings.experimental.batch.description": "Включить пакетную обработку вызовов инструментов",
  "settings.experimental.imageGeneration.title": "Генерация изображений",
  "settings.experimental.imageGeneration.description": "Включить генерацию изображений с помощью ИИ",
  "settings.agentBehaviour.sharedAgentBoard.title": "aks_copilot Swarm",
  "settings.agentBehaviour.sharedAgentBoard.description":
    "Предоставьте общую доску основному сеансу и его подагентам, выполняющим задачи, включая вложенных подагентов. Используйте её для параллельных попыток найти решение или взаимодополняющей работы, а не для каждой задачи.",
  "settings.experimental.imageGenerationModel.title": "Модель изображений",
  "settings.experimental.imageGenerationModel.description": "Модель генерации изображений",
  "settings.experimental.imageGenerationModel.placeholder": "По умолчанию (Auto Router)",
  "settings.models.speechToTextModel.customDescription":
    "Идентификатор модели, отправляемый в ваш собственный эндпоинт транскрипции, например whisper-1.",
  "settings.models.speechToTextModel.customPlaceholder": "whisper-1",
  "settings.models.speechToTextBaseUrl.title": "Базовый URL речи в текст",
  "settings.models.speechToTextBaseUrl.description":
    "Использовать совместимый с OpenAI API транскрипции вместо aks_copilot Gateway. Модели читаются из /models, аудио отправляется в /audio/transcriptions. Оставьте пустым, чтобы использовать aks_copilot Gateway.",
  "settings.models.speechToTextBaseUrl.placeholder": "https://api.openai.com/v1",
  "settings.models.speechToTextApiKey.title": "Ключ API речи в текст",
  "settings.models.speechToTextApiKey.description":
    "Bearer-токен, отправляемый на собственный базовый URL транскрипции. Хранится в файле конфигурации aks_copilot.",
  "settings.models.speechToTextApiKey.placeholder": "sk-...",
  "settings.models.speechToText.disabledDescription":
    "Включите провайдер aks_copilot и выполните вход, чтобы использовать Speech to Text, либо укажите ниже свой базовый URL транскрипции.",
  "settings.models.speechToText.remoteDescription":
    "Голосовой ввод недоступен в удалённых окнах. Откройте aks_copilot в локальном окне, чтобы использовать микрофон.",
  "settings.models.speechToTextModel.title": "Модель речи в текст",
  "settings.models.speechToTextModel.description": "Выберите модель транскрипции aks_copilot Gateway для голосового ввода.",
  "settings.experimental.nativeNotebookTools.title": "Нативные инструменты блокнотов",
  "settings.experimental.nativeNotebookTools.description":
    "Включить экспериментальные инструменты для чтения, редактирования и выполнения блокнотов VS Code",
  "settings.experimental.continueOnDeny.title": "Продолжить при отказе",
  "settings.experimental.continueOnDeny.description": "Продолжить цикл агента при отказе в разрешении",
  "settings.sandboxing.title": "Изоляция в песочнице",
  "settings.sandboxing.network.title": "Ограничить доступ к сети",
  "settings.sandboxing.network.description":
    "Блокировать прямой исходящий доступ из команд, инициированных моделью, и HTTP-инструментов. Локальные и удалённые MCP-инструменты недоступны, пока это ограничение активно. Трафик провайдеров и доверенные хуки плагинов не подпадают под это ограничение.",
  "settings.sandboxing.allowedHosts.title": "Разрешенные сетевые назначения",
  "settings.sandboxing.allowedHosts.description":
    "Целевые DNS-хосты и порты для прокси-трафика HTTP и HTTPS в песочнице. GitHub CLI и HTTPS Git обычно требуют github.com:443 и api.github.com:443.",
  "settings.sandboxing.writablePaths.title": "Дополнительные пути для записи",
  "settings.sandboxing.writablePaths.description":
    "Дополнительные пути файловой системы, в которые разрешена запись в песочнице (например, /tmp, /var/log). Они объединяются с путями записи по умолчанию при активной песочнице.",
  "settings.experimental.multiProject.title": "Мультипроектный Agent Manager",
  "settings.experimental.claudeMigration.title": "Миграция Claude Code",
  "settings.experimental.claudeMigration.description":
    "Однократно импортируйте поддерживаемые глобальные инструкции CLAUDE.md, простые навыки и отключённые определения MCP. Исходные файлы Claude не изменяются; после включения перезапустите backend.",
  "settings.experimental.multiProject.description":
    "Включите управление сессиями и рабочими деревьями в нескольких репозиториях в Agent Manager. Текущий репозиторий рабочего пространства всегда является проектом по умолчанию.",
  "settings.experimental.mcpTimeout.title": "Таймаут MCP (мс)",
  "settings.experimental.mcpTimeout.description": "Таймаут запросов MCP-сервера в миллисекундах",
  "settings.experimental.remote.title": "Управление Remote",
  "settings.experimental.remote.description":
    "Включите управление Remote сеансами через aks_copilot Cloud. Это также повлияет на CLI на этом компьютере.",
  "settings.experimental.remote.current": "Текущее состояние:",
  "settings.experimental.remote.startup": "Автоматически включать при запуске:",
  "settings.experimental.remote.active": "Активно",
  "settings.experimental.remote.inactive": "Неактивно",
  "settings.experimental.remote.hint": "Используйте /remote в чате для переключения",
  "settings.experimental.toolToggles": "Переключатели инструментов",
  "settings.agentBehaviour.defaultAgent.title": "Агент по умолчанию",
  "settings.agentBehaviour.defaultAgent.description": "Агент при отсутствии указания",
  "settings.agentBehaviour.availableAgents": "Доступные агенты",
  "settings.agentBehaviour.modelOverride.title": "Переопределение модели",
  "settings.agentBehaviour.modelOverride.description": "Переопределить модель по умолчанию для этого агента",
  "settings.agentBehaviour.variantOverride.title": "Переопределение варианта",
  "settings.agentBehaviour.variantOverride.description": "Переопределить вариант модели для этого агента",
  "settings.agentBehaviour.temperature.title": "Температура",
  "settings.agentBehaviour.temperature.description":
    "Управляет степенью случайности ответов ИИ (0–2). Низкие значения (например, 0.2) дают более сфокусированный и последовательный результат. Высокие значения (например, 1.0) дают более разнообразные и творческие ответы. Оставьте поле пустым, чтобы использовать значение модели по умолчанию.",
  "settings.agentBehaviour.topP.title": "Top P",
  "settings.agentBehaviour.topP.description":
    "Порог nucleus-сэмплирования (0–1). Ограничивает выбор токенов минимальным набором, совокупная вероятность которого достигает P. Низкие значения делают результат более сфокусированным, а высокие допускают больше разнообразия. Оставьте поле пустым, чтобы использовать значение модели по умолчанию.",
  "settings.agentBehaviour.maxSteps.title": "Макс. шагов",
  "settings.agentBehaviour.maxSteps.description":
    "Максимальное количество шагов агента. При достижении лимита агенту даётся указание прекратить использовать инструменты и дать окончательный ответ. Увеличьте для сложных многоэтапных задач; уменьшите, чтобы ответы были короче и предсказуемее.",
  "settings.agentBehaviour.hidden.title": "Скрытый",
  "settings.agentBehaviour.hidden.description": "Скрыть этого агента из переключателя режимов в поле ввода чата",
  "settings.agentBehaviour.disable.title": "Отключён",
  "settings.agentBehaviour.disable.description": "Полностью отключить этого агента — он не будет отображаться нигде",
  "settings.agentBehaviour.badge.hidden": "скрытый",
  "settings.agentBehaviour.badge.disabled": "отключён",
  "settings.agentBehaviour.badge.deprecated": "Устаревший",
  "settings.agentBehaviour.discoveredSkills": "Обнаруженные навыки",
  "settings.agentBehaviour.noSkillsFound":
    "Навыки не обнаружены. Добавьте пути к папкам навыков или URL-адреса ниже, чтобы сделать навыки доступными.",
  "settings.agentBehaviour.noAgentsFound": "Агенты не найдены.",
  "settings.agentBehaviour.createMode": "Создать новый режим",
  "settings.agentBehaviour.createMode.name": "Название",
  "settings.agentBehaviour.createMode.name.placeholder": "например, reviewer",
  "settings.agentBehaviour.createMode.name.description":
    "Уникальный идентификатор режима. Используйте только строчные буквы, цифры и дефисы.",
  "settings.agentBehaviour.createMode.description": "Описание",
  "settings.agentBehaviour.createMode.description.placeholder":
    "например, Проверяет код на качество и соответствие лучшим практикам",
  "settings.agentBehaviour.createMode.description.help": "Краткое описание того, что делает этот режим.",
  "settings.agentBehaviour.createMode.prompt": "Системный промпт",
  "settings.agentBehaviour.createMode.prompt.placeholder":
    "например, Вы ревьюер кода. Сосредоточьтесь на качестве кода, лучших практиках и потенциальных ошибках.",
  "settings.agentBehaviour.createMode.prompt.help": "Инструкции для ИИ-агента при использовании этого режима.",
  "settings.agentBehaviour.createMode.button": "Создать",
  "settings.agentBehaviour.createMode.cancel": "Отмена",
  "settings.agentBehaviour.createMode.nameRequired": "Название обязательно",
  "settings.agentBehaviour.createMode.nameInvalid": "Название может содержать только строчные буквы, цифры и дефисы",
  "settings.agentBehaviour.createMode.nameTaken": "Режим с таким названием уже существует",
  "settings.agentBehaviour.importMode": "Импорт",
  "settings.agentBehaviour.importMode.invalidName":
    "Недопустимое имя режима в файле. Имя должно начинаться со строчной буквы и содержать только строчные буквы, цифры и дефисы.",
  "settings.agentBehaviour.importMode.nameTaken": "Режим с таким названием уже существует.",
  "settings.agentBehaviour.importMode.invalidJson":
    "Недопустимый файл JSON. Пожалуйста, выберите корректный файл определения агента.",
  "settings.agentBehaviour.importMode.tooLarge": "Файл слишком большой. Определения агентов должны быть менее 1 МБ.",
  "settings.agentBehaviour.exportMode": "Экспортировать определение агента",
  "settings.agentBehaviour.editMode": "Редактировать режим",
  "settings.agentBehaviour.editMode.description": "Описание",
  "settings.agentBehaviour.editMode.prompt": "Системный промпт",
  "settings.agentBehaviour.editMode.save": "Готово",
  "settings.agentBehaviour.editMode.back": "Вернуться к списку",
  "settings.agentBehaviour.editMode.native":
    "Это встроенный режим. Его базовое определение нельзя изменить, но вы можете настроить переопределения ниже.",
  "settings.agentBehaviour.editMode.promptOverride":
    "Пользовательское переопределение промпта для этого встроенного режима",
  "settings.agentBehaviour.badge.subagent": "субагент",
  "settings.agentBehaviour.permissions.title": "Вычисленные разрешения",
  "settings.agentBehaviour.permissions.count": "{{count}} правил",
  "settings.agentBehaviour.permissions.effective": "Действующие (wildcard):",
  "settings.agentBehaviour.permissions.col.tool": "Инструмент",
  "settings.agentBehaviour.permissions.col.pattern": "Шаблон",
  "settings.agentBehaviour.permissions.col.action": "Действие",
  "settings.agentBehaviour.permissions.copy": "Скопировать разрешения как JSON",
  "settings.agentBehaviour.permissions.hint":
    "Правила оцениваются по порядку — побеждает последнее совпавшее правило. Это разрешенный набор правил из бэкенда CLI.",
  "settings.agentBehaviour.removeAgent.title": "Удалить агент",
  "settings.agentBehaviour.removeAgent.confirm": 'Удалить агент "{{name}}"? Это отключит агент, обновив конфигурацию.',
  "settings.agentBehaviour.removeAgent.button": "Удалить",
  "settings.agentBehaviour.removeMcp.title": "Удалить сервер MCP",
  "settings.agentBehaviour.removeMcp.confirm": 'Удалить сервер MCP "{{name}}"? Это удалит его из вашей конфигурации.',
  "settings.agentBehaviour.removeMcp.button": "Удалить",
  "settings.agentBehaviour.editMcp": "Редактировать сервер MCP",
  "settings.agentBehaviour.editMcp.transportLocal": "Локальный сервер (транспорт stdio)",
  "settings.agentBehaviour.editMcp.transportRemote": "Удалённый сервер (транспорт SSE/HTTP)",
  "settings.agentBehaviour.editMcp.env": "Переменные окружения",
  "settings.agentBehaviour.editMcp.env.help": "Переменные, передаваемые процессу сервера MCP.",
  "settings.agentBehaviour.addMcp.command": "Команда",
  "settings.agentBehaviour.addMcp.command.placeholder": "e.g. npx",
  "settings.agentBehaviour.addMcp.args": "Аргументы",
  "settings.agentBehaviour.addMcp.args.help": "Один аргумент на строку. Пути с пробелами сохраняются как есть.",
  "settings.agentBehaviour.addMcp.args.placeholder": "e.g.\n-y\n@modelcontextprotocol/server-filesystem\n/tmp",
  "settings.agentBehaviour.addMcp.url": "URL сервера",
  "settings.agentBehaviour.addMcp.url.placeholder": "e.g. http://localhost:3000/sse",
  "settings.agentBehaviour.skillPaths": "Пути папок навыков",
  "settings.agentBehaviour.skillUrls": "URL навыков",
  "settings.agentBehaviour.removeSkill.title": "Удалить навык",
  "settings.agentBehaviour.removeSkill.confirm":
    'Удалить навык "{{name}}"? Это приведет к удалению файлов навыка с диска.',
  "settings.agentBehaviour.removeSkill.button": "Удалить",
  "settings.agentBehaviour.rules.description":
    "Правила — это файлы инструкций, которые направляют поведение агента. Они включаются в системный промпт для каждого разговора. Добавьте пути к файлам ниже, чтобы включить дополнительные правила.",
  "settings.agentBehaviour.instructionFiles": "Дополнительные файлы инструкций",
  "settings.agentBehaviour.instructionFiles.description": "Пути к дополнительным файлам инструкций в системном промпте",
  "settings.agentBehaviour.pushFixes.title": "Отправлять исправления пул-реквеста",
  "settings.agentBehaviour.pushFixes.description":
    "Когда вы отправляете агенту ошибки CI или комментарии ревью из пул-реквеста либо обновляете worktree из базовой ветки, попросить его сделать коммит и push, чтобы пул-реквест обновился. Запросы разрешений по-прежнему действуют. Отключите, чтобы делать коммиты вручную.",
  "settings.agentBehaviour.claudeCompat.heading": "Совместимость с Claude Code",
  "settings.agentBehaviour.claudeCompat.title": "Загружать файлы Claude Code",
  "settings.agentBehaviour.claudeCompat.description":
    "Загружать инструкции CLAUDE.md и навыки из каталога конфигурации Claude Code в сессии. Включите эту опцию, если хотите, чтобы aks_copilot использовал ваши инструкции и навыки Claude Code. Требуется перезапуск.",
  "settings.agentBehaviour.mcpDetail.command": "Команда",
  "settings.agentBehaviour.mcpDetail.args": "Аргументы",
  "settings.agentBehaviour.mcpDetail.env": "Окружение",
  "settings.agentBehaviour.mcpBrowseMarketplace": "Обзор Marketplace",
  "settings.agentBehaviour.mcpEmpty":
    "MCP-серверы не настроены. Добавьте MCP-серверы в kilo.jsonc или попросите агента добавить их.",
  "settings.agentBehaviour.workflows.description":
    "Рабочие процессы — это пользовательские слэш-команды, определённые в вашей конфигурации. Введите /command-name в чате, чтобы вызвать их. Команды настраиваются в opencode.json в разделе 'command'.",
  "settings.agentBehaviour.workflows.empty":
    "Пользовательские команды не настроены. Добавьте команды в opencode.json, чтобы увидеть их здесь.",
  "settings.agentBehaviour.workflows.detail.description": "Описание",
  "settings.agentBehaviour.workflows.detail.template": "Шаблон",
  "settings.agentBehaviour.workflows.model": "модель",
  "settings.agentBehaviour.workflows.variant": "вариант",
  "settings.agentBehaviour.workflows.modelDescription": "Глобальное переопределение модели",
  "settings.experimental.codeMode.title": "Программные вызовы инструментов",
  "settings.experimental.codeMode.description":
    "Направляет вызовы инструментов MCP через изолированную среду выполнения JavaScript с обнаружением инструментов по запросу вместо прямого предоставления каждого инструмента MCP. Экономит контекст при подключении множества инструментов MCP.",
  "settings.sandboxing.enabled.title": "Песочница",
  "settings.sandboxing.enabled.description":
    "Выполнять команды оболочки агента в песочнице на уровне ОС, которая ограничивает запись в каталоги состояния проекта и aks_copilot",
  "settings.autoApprove.description":
    "Определите правила запуска инструментов. Большинство инструментов по умолчанию Разрешены. Для doom_loop и external_directory по умолчанию установлено Спрашивать.",
  "settings.autoApprove.maxCost.title": "Оповещение о стоимости сессии",
  "settings.autoApprove.maxCost.description":
    "Предупреждать перед продолжением сессии, если ее стоимость превышает эту сумму в USD. Используйте целые доллары; оставьте пустым, чтобы отключить.",
  "settings.autoApprove.level.allow": "Разрешить",
  "settings.autoApprove.level.ask": "Спросить",
  "settings.autoApprove.level.deny": "Отклонить",
  "settings.autoApprove.wildcardLabel.commands": "Все команды (*)",
  "settings.autoApprove.wildcardLabel.paths": "Все пути (*)",
  "settings.autoApprove.exceptions": "Исключения",
  "settings.autoApprove.addCommand": "Добавить команду",
  "settings.autoApprove.addPath": "Добавить путь",
  "settings.autoApprove.placeholder.command": "например, git *",
  "settings.autoApprove.placeholder.path": "например, *.env",
  "settings.autoApprove.tool.read": "Чтение файлов. Разрешает агенту читать файлы, соответствующие указанному пути.",
  "settings.autoApprove.tool.edit":
    "Изменение файлов. Разрешает агенту создавать или редактировать файлы, включая патчи и обновления нескольких файлов.",
  "settings.autoApprove.tool.glob":
    "Поиск файлов по шаблону. Разрешает поиск файлов с использованием glob-шаблонов (например, src/**/*.ts).",
  "settings.autoApprove.tool.grep":
    "Поиск по содержимому файлов. Разрешает поиск на основе регулярных выражений внутри файлов.",
  "settings.autoApprove.tool.list":
    "Просмотр содержимого каталогов. Разрешает просмотр файлов и папок внутри каталога.",
  "settings.autoApprove.tool.bash":
    "Выполнение команд терминала. Разрешает выполнение команд оболочки (например, git status).",
  "settings.autoApprove.tool.task":
    "Запуск субагентов. Разрешает запуск специализированных субагентов для конкретных задач.",
}
