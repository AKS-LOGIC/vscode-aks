import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/tr/00-session"
import { part01 } from "./parts/tr/01-task"
import { part02 } from "./parts/tr/02-sidebar"
import { part03 } from "./parts/tr/03-session"
import { part04 } from "./parts/tr/04-settings"
import { part05 } from "./parts/tr/05-settings"
import { part06 } from "./parts/tr/06-diffviewer"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "Anaconda Desktop'a bağlan",
  "provider.anaconda.title.manage": "Anaconda Desktop'ı yönet",
  "provider.anaconda.status.checking": "Anaconda Desktop kontrol ediliyor...",
  "provider.anaconda.status.opening": "Anaconda Desktop açılıyor...",
  "provider.anaconda.status.syncing": "Sağlayıcı modelleri yenileniyor...",
  "provider.anaconda.status.ready": "Bağlanmaya hazır",
  "provider.anaconda.status.waiting": "Desktop bekleniyor",
  "provider.anaconda.status.attention": "İlgi gerekiyor",
  "provider.anaconda.status.unavailable": "Kullanılamıyor",
  "provider.anaconda.state.unsupported": "Anaconda Desktop {{platform}} üzerinde desteklenmiyor.",
  "provider.anaconda.state.notInstalled":
    "Anaconda Desktop'ı bu makineye kurun, ardından buraya dönün. aks_copilot kurulumu sizin için çalıştırmaz.",
  "provider.anaconda.state.notRunning":
    "Anaconda Desktop'ı açın, kurulumu tamamlayıp oturum açın, ardından Tekrar kontrol et'i seçin.",
  "provider.anaconda.state.invalidConfig":
    "Anaconda Desktop kurulumu eksik. Desktop'ı açın, kurulumu tamamlayın ve gerekirse yeniden başlatın.",
  "provider.anaconda.state.signedOut": "aks_copilot'yu bağlamadan önce Anaconda Desktop'ı açın ve oturum açın.",
  "provider.anaconda.state.unauthorized":
    "aks_copilot Anaconda Desktop'a erişemedi. Desktop'ı açın, tekrar oturum açın ve gerekirse yeniden başlatın.",
  "provider.anaconda.state.unavailable":
    "Anaconda Desktop henüz yanıt vermiyor. Açın ve uygulamanın başlamasını bekleyin.",
  "provider.anaconda.state.noModel":
    "Anaconda Desktop'ta bir metin üretme modeli indirin. Mümkünse araç çağırma destekli bir model seçin, ardından sunucusunu başlatın.",
  "provider.anaconda.state.noServer_one":
    "İndirilmiş 1 metin üretme modeli kullanılabilir. Anaconda Desktop'ta bir model sunucusu başlatın. Araç çağırma desteği olan modeller önemle tavsiye edilir.",
  "provider.anaconda.state.noServer_other":
    "İndirilmiş {{count}} metin üretme modeli kullanılabilir. Anaconda Desktop'ta bir model sunucusu başlatın. Araç çağırma desteği olan modeller önemle tavsiye edilir.",
  "provider.anaconda.state.unhealthy":
    "Etkin çıkarım sunucusu henüz sağlıklı değil. Anaconda Desktop'ta kontrol edin ve gerekirse sunucuyu yeniden başlatın.",
  "provider.anaconda.state.ready":
    "aks_copilot sağlıklı bir yerel metin üretme sunucusu buldu ve mevcut bağlantı ayarlarını içe aktarabilir.",
  "provider.anaconda.server": "Etkin çıkarım sunucusu",
  "provider.anaconda.context": "Bağlam penceresi",
  "provider.anaconda.contextValue": "{{count}} token",
  "provider.anaconda.tools": "Araç çağırma",
  "provider.anaconda.tools.supported": "Destekleniyor",
  "provider.anaconda.tools.unsupported": "Etkin değil",
  "provider.anaconda.tools.unknown": "Bilinmiyor",
  "provider.anaconda.warning.title": "Araç desteği sınırlı",
  "provider.anaconda.warning.description":
    "Bu sunucu araç çağırmayı doğrulamıyor. Kodlama aracısı eylemleri başarısız olabilir veya kullanılamayabilir. Yalnızca bu sınırlamaları kabul ediyorsanız devam edin.",
  "provider.anaconda.action.download": "Anaconda Desktop'ı indir",
  "provider.anaconda.action.open": "Anaconda Desktop'ı aç",
  "provider.anaconda.action.checkAgain": "Tekrar kontrol et",
  "provider.anaconda.action.continue": "Yine de devam et",
  "provider.anaconda.action.manage": "Yönet / Yenile",
  "provider.anaconda.toast.refreshed.title": "Anaconda Desktop yenilendi",
  "provider.anaconda.toast.refreshed.description": "Etkin yerel sunucu ve modeller aks_copilot'da güncel.",
  "settings.providers.note.anacondaDesktop": "Anaconda Desktop tarafından yerel olarak sunulan bir model çalıştırın.",
  "settings.providers.tag.local": "Yerel",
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
