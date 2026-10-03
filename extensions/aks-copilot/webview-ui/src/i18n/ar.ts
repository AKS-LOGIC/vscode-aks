import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/ar/00-session"
import { part01 } from "./parts/ar/01-task"
import { part02 } from "./parts/ar/02-sidebar"
import { part03 } from "./parts/ar/03-workstyle"
import { part04 } from "./parts/ar/04-settings"
import { part05 } from "./parts/ar/05-settings"
import { part06 } from "./parts/ar/06-settings"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "توصيل Anaconda Desktop",
  "provider.anaconda.title.manage": "إدارة Anaconda Desktop",
  "provider.anaconda.status.checking": "جارٍ التحقق من Anaconda Desktop...",
  "provider.anaconda.status.opening": "جارٍ فتح Anaconda Desktop...",
  "provider.anaconda.status.syncing": "جارٍ تحديث نماذج الموفر...",
  "provider.anaconda.status.ready": "جاهز للتوصيل",
  "provider.anaconda.status.waiting": "في انتظار Desktop",
  "provider.anaconda.status.attention": "يحتاج إلى انتباه",
  "provider.anaconda.status.unavailable": "غير متوفر",
  "provider.anaconda.state.unsupported": "Anaconda Desktop غير مدعوم على {{platform}}.",
  "provider.anaconda.state.notInstalled":
    "ثبّت Anaconda Desktop على هذا الجهاز، ثم عُد إلى هنا. لا يقوم aks_copilot بتشغيل المثبّت نيابةً عنك.",
  "provider.anaconda.state.notRunning": "افتح Anaconda Desktop، وأكمل الإعداد وسجّل الدخول، ثم اختر تحقق مرة أخرى.",
  "provider.anaconda.state.invalidConfig":
    "إعداد Anaconda Desktop غير مكتمل. افتح Desktop، وأكمل الإعداد، وأعد تشغيله إذا لزم الأمر.",
  "provider.anaconda.state.signedOut": "افتح Anaconda Desktop وسجّل الدخول قبل توصيل aks_copilot.",
  "provider.anaconda.state.unauthorized":
    "تعذّر على aks_copilot الوصول إلى Anaconda Desktop. افتح Desktop، وسجّل الدخول مرة أخرى، وأعد تشغيله إذا لزم الأمر.",
  "provider.anaconda.state.unavailable":
    "لا يستجيب Anaconda Desktop بعد. افتحه وانتظر حتى ينتهي التطبيق من بدء التشغيل.",
  "provider.anaconda.state.noModel":
    "في Anaconda Desktop، نزّل نموذجًا لتوليد النصوص. اختر نموذجًا يدعم استدعاء الأدوات إن أمكن، ثم شغّل خادمه.",
  "provider.anaconda.state.noServer_one":
    "يتوفر نموذج واحد مُنزّل لتوليد النصوص. في Anaconda Desktop، شغّل خادم نموذج. يوصى بشدة باستخدام نماذج تدعم استدعاء الأدوات.",
  "provider.anaconda.state.noServer_other":
    "تتوفر نماذج مُنزّلة لتوليد النصوص، وعددها {{count}}. في Anaconda Desktop، شغّل خادم نموذج. يوصى بشدة باستخدام نماذج تدعم استدعاء الأدوات.",
  "provider.anaconda.state.unhealthy":
    "خادم الاستدلال النشط ليس في حالة سليمة بعد. تحقق منه في Anaconda Desktop وأعد تشغيل الخادم إذا لزم الأمر.",
  "provider.anaconda.state.ready":
    "عثر aks_copilot على خادم محلي سليم لتوليد النصوص ويمكنه استيراد إعدادات الاتصال الحالية الخاصة به.",
  "provider.anaconda.server": "خادم الاستدلال النشط",
  "provider.anaconda.context": "نافذة السياق",
  "provider.anaconda.contextValue": "{{count}} رمز",
  "provider.anaconda.tools": "استدعاء الأدوات",
  "provider.anaconda.tools.supported": "مدعوم",
  "provider.anaconda.tools.unsupported": "غير مُفعّل",
  "provider.anaconda.tools.unknown": "غير معروف",
  "provider.anaconda.warning.title": "دعم الأدوات محدود",
  "provider.anaconda.warning.description":
    "لا يؤكد هذا الخادم استدعاء الأدوات. قد تفشل إجراءات وكيل البرمجة أو تكون غير متوفرة. تابع فقط إذا قبلت هذه القيود.",
  "provider.anaconda.action.download": "تنزيل Anaconda Desktop",
  "provider.anaconda.action.open": "فتح Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "تحقق مرة أخرى",
  "provider.anaconda.action.continue": "تابع على أي حال",
  "provider.anaconda.action.manage": "إدارة / تحديث",
  "provider.anaconda.toast.refreshed.title": "تم تحديث Anaconda Desktop",
  "provider.anaconda.toast.refreshed.description": "الخادم المحلي النشط والنماذج محدّثة في aks_copilot.",
  "settings.providers.note.anacondaDesktop": "شغّل نموذجًا يُقدّم محليًا بواسطة Anaconda Desktop.",
  "settings.providers.tag.local": "محلي",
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
