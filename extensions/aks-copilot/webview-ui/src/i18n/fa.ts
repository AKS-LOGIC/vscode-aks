import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/fa/00-session"
import { part01 } from "./parts/fa/01-task"
import { part02 } from "./parts/fa/02-common"
import { part03 } from "./parts/fa/03-profile"
import { part04 } from "./parts/fa/04-settings"
import { part05 } from "./parts/fa/05-settings"
import { part06 } from "./parts/fa/06-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "اتصال به Anaconda Desktop",
  "provider.anaconda.title.manage": "مدیریت Anaconda Desktop",
  "provider.anaconda.status.checking": "در حال بررسی Anaconda Desktop...",
  "provider.anaconda.status.opening": "در حال باز کردن Anaconda Desktop...",
  "provider.anaconda.status.syncing": "در حال به‌روزرسانی مدل‌های ارائه‌دهنده...",
  "provider.anaconda.status.ready": "آماده اتصال",
  "provider.anaconda.status.waiting": "در انتظار Desktop",
  "provider.anaconda.status.attention": "نیاز به توجه",
  "provider.anaconda.status.unavailable": "در دسترس نیست",
  "provider.anaconda.state.unsupported": "Anaconda Desktop در {{platform}} پشتیبانی نمی‌شود.",
  "provider.anaconda.state.notInstalled":
    "Anaconda Desktop را روی این دستگاه نصب کنید، سپس به اینجا بازگردید. aks_copilot نصب‌کننده را برای شما اجرا نمی‌کند.",
  "provider.anaconda.state.notRunning":
    "Anaconda Desktop را باز کنید، راه‌اندازی را تکمیل کرده و وارد شوید، سپس «بررسی مجدد» را انتخاب کنید.",
  "provider.anaconda.state.invalidConfig":
    "راه‌اندازی Anaconda Desktop ناقص است. Desktop را باز کنید، راه‌اندازی را تکمیل کنید و در صورت نیاز آن را مجدداً راه‌اندازی کنید.",
  "provider.anaconda.state.signedOut": "قبل از اتصال aks_copilot، Anaconda Desktop را باز کرده و وارد شوید.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot نتوانست به Anaconda Desktop دسترسی پیدا کند. Desktop را باز کنید، دوباره وارد شوید و در صورت نیاز آن را مجدداً راه‌اندازی کنید.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop هنوز پاسخ نمی‌دهد. آن را باز کنید و منتظر بمانید تا برنامه کاملاً راه‌اندازی شود.",
  "provider.anaconda.state.noModel":
    "در Anaconda Desktop، یک مدل تولید متن دانلود کنید. در صورت امکان مدلی با قابلیت فراخوانی ابزار انتخاب کنید، سپس سرور آن را راه‌اندازی کنید.",
  "provider.anaconda.state.noServer_one":
    "۱ مدل تولید متن دانلودشده در دسترس است. در Anaconda Desktop، یک سرور مدل راه‌اندازی کنید. مدل‌های دارای پشتیبانی از فراخوانی ابزار به شدت توصیه می‌شوند.",
  "provider.anaconda.state.noServer_other":
    "{{count}} مدل تولید متن دانلودشده در دسترس است. در Anaconda Desktop، یک سرور مدل راه‌اندازی کنید. مدل‌های دارای پشتیبانی از فراخوانی ابزار به شدت توصیه می‌شوند.",
  "provider.anaconda.state.unhealthy":
    "سرور استنتاج فعال هنوز سالم نیست. آن را در Anaconda Desktop بررسی کنید و در صورت نیاز سرور را مجدداً راه‌اندازی کنید.",
  "provider.anaconda.state.ready":
    "aks_copilot یک سرور تولید متن محلی سالم پیدا کرد و می‌تواند تنظیمات اتصال فعلی آن را وارد کند.",
  "provider.anaconda.server": "سرور استنتاج فعال",
  "provider.anaconda.context": "پنجره زمینه",
  "provider.anaconda.contextValue": "{{count}} توکن",
  "provider.anaconda.tools": "فراخوانی ابزار",
  "provider.anaconda.tools.supported": "پشتیبانی می‌شود",
  "provider.anaconda.tools.unsupported": "فعال نیست",
  "provider.anaconda.tools.unknown": "نامشخص",
  "provider.anaconda.warning.title": "پشتیبانی از ابزار محدود است",
  "provider.anaconda.warning.description":
    "این سرور فراخوانی ابزار را تأیید نمی‌کند. اقدامات عامل کدنویسی ممکن است با شکست مواجه شوند یا در دسترس نباشند. تنها در صورت پذیرش این محدودیت‌ها ادامه دهید.",
  "provider.anaconda.action.download": "دانلود Anaconda Desktop",
  "provider.anaconda.action.open": "باز کردن Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "بررسی مجدد",
  "provider.anaconda.action.continue": "ادامه به هر حال",
  "provider.anaconda.action.manage": "مدیریت / بازنشانی",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop بازنشانی شد",
  "provider.anaconda.toast.refreshed.description": "سرور محلی فعال و مدل‌ها در aks_copilot به‌روز هستند.",
  "settings.providers.note.anacondaDesktop": "یک مدل ارائه‌شده به‌صورت محلی توسط Anaconda Desktop را اجرا کنید.",
  "settings.providers.tag.local": "محلی",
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
