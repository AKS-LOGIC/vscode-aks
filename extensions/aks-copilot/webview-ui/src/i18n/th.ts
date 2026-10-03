import { cloudProviderDict } from "./cloud-provider"

import { part00 } from "./parts/th/00-session"
import { part01 } from "./parts/th/01-task"
import { part02 } from "./parts/th/02-sidebar"
import { part03 } from "./parts/th/03-session"
import { part04 } from "./parts/th/04-settings"
import { part05 } from "./parts/th/05-settings"
import { part06 } from "./parts/th/06-settings"

export const anacondaDesktopDict = {
  "provider.anaconda.title.connect": "เชื่อมต่อ Anaconda Desktop",
  "provider.anaconda.title.manage": "จัดการ Anaconda Desktop",
  "provider.anaconda.status.checking": "กำลังตรวจสอบ Anaconda Desktop...",
  "provider.anaconda.status.opening": "กำลังเปิด Anaconda Desktop...",
  "provider.anaconda.status.syncing": "กำลังรีเฟรชโมเดลของผู้ให้บริการ...",
  "provider.anaconda.status.ready": "พร้อมเชื่อมต่อ",
  "provider.anaconda.status.waiting": "กำลังรอ Desktop",
  "provider.anaconda.status.attention": "ต้องการการดำเนินการ",
  "provider.anaconda.status.unavailable": "ไม่พร้อมใช้งาน",
  "provider.anaconda.state.unsupported": "Anaconda Desktop ไม่รองรับบน {{platform}}",
  "provider.anaconda.state.notInstalled":
    "ติดตั้ง Anaconda Desktop บนเครื่องนี้ แล้วกลับมาที่นี่ aks_copilot จะไม่เรียกใช้ตัวติดตั้งให้คุณ",
  "provider.anaconda.state.notRunning":
    "เปิด Anaconda Desktop ตั้งค่าให้เสร็จและลงชื่อเข้าใช้ แล้วเลือกตรวจสอบอีกครั้ง",
  "provider.anaconda.state.invalidConfig":
    "การตั้งค่า Anaconda Desktop ยังไม่สมบูรณ์ เปิด Desktop ตั้งค่าให้เสร็จ และรีสตาร์ทหากจำเป็น",
  "provider.anaconda.state.signedOut": "เปิด Anaconda Desktop และลงชื่อเข้าใช้ก่อนเชื่อมต่อ aks_copilot",
  "provider.anaconda.state.unauthorized":
    "aks_copilot ไม่สามารถเข้าถึง Anaconda Desktop ได้ เปิด Desktop ลงชื่อเข้าใช้อีกครั้ง และรีสตาร์ทหากจำเป็น",
  "provider.anaconda.state.unavailable": "Anaconda Desktop ยังไม่ตอบสนอง เปิดและรอให้แอปพลิเคชันเริ่มทำงานเสร็จ",
  "provider.anaconda.state.noModel":
    "ใน Anaconda Desktop ดาวน์โหลดโมเดลสร้างข้อความ เลือกโมเดลที่รองรับการเรียกใช้เครื่องมือเมื่อเป็นไปได้ แล้วเริ่มเซิร์ฟเวอร์ของโมเดลนั้น",
  "provider.anaconda.state.noServer_one":
    "มีโมเดลสร้างข้อความที่ดาวน์โหลดไว้แล้วพร้อมใช้งานอยู่ 1 โมเดล โปรดเริ่มเซิร์ฟเวอร์โมเดลใน Anaconda Desktop ขอแนะนำอย่างยิ่งให้ใช้โมเดลที่รองรับการเรียกใช้เครื่องมือ",
  "provider.anaconda.state.noServer_other":
    "มีโมเดลสร้างข้อความที่ดาวน์โหลดไว้แล้วพร้อมใช้งานอยู่ {{count}} โมเดล โปรดเริ่มเซิร์ฟเวอร์โมเดลใน Anaconda Desktop ขอแนะนำอย่างยิ่งให้ใช้โมเดลที่รองรับการเรียกใช้เครื่องมือ",
  "provider.anaconda.state.unhealthy":
    "เซิร์ฟเวอร์การอนุมานที่ใช้งานอยู่ยังไม่พร้อมใช้งาน ตรวจสอบใน Anaconda Desktop และรีสตาร์ทเซิร์ฟเวอร์หากจำเป็น",
  "provider.anaconda.state.ready":
    "aks_copilot พบเซิร์ฟเวอร์สร้างข้อความในเครื่องที่พร้อมใช้งาน และสามารถนำเข้าการตั้งค่าการเชื่อมต่อปัจจุบันได้",
  "provider.anaconda.server": "เซิร์ฟเวอร์การอนุมานที่ใช้งานอยู่",
  "provider.anaconda.context": "หน้าต่างบริบท",
  "provider.anaconda.contextValue": "{{count}} โทเค็น",
  "provider.anaconda.tools": "การเรียกใช้เครื่องมือ",
  "provider.anaconda.tools.supported": "รองรับ",
  "provider.anaconda.tools.unsupported": "ไม่ได้เปิดใช้งาน",
  "provider.anaconda.tools.unknown": "ไม่ทราบ",
  "provider.anaconda.warning.title": "การรองรับเครื่องมือมีข้อจำกัด",
  "provider.anaconda.warning.description":
    "เซิร์ฟเวอร์นี้ไม่ยืนยันการเรียกใช้เครื่องมือ การทำงานของเอเจนต์เขียนโค้ดอาจล้มเหลวหรือไม่พร้อมใช้งาน ดำเนินการต่อเฉพาะเมื่อคุณยอมรับข้อจำกัดเหล่านี้",
  "provider.anaconda.action.download": "ดาวน์โหลด Anaconda Desktop",
  "provider.anaconda.action.open": "เปิด Anaconda Desktop",
  "provider.anaconda.action.checkAgain": "ตรวจสอบอีกครั้ง",
  "provider.anaconda.action.continue": "ดำเนินการต่อ",
  "provider.anaconda.action.manage": "จัดการ / รีเฟรช",
  "provider.anaconda.toast.refreshed.title": "รีเฟรช Anaconda Desktop แล้ว",
  "provider.anaconda.toast.refreshed.description": "เซิร์ฟเวอร์ในเครื่องและโมเดลที่ใช้งานอยู่เป็นปัจจุบันใน aks_copilot แล้ว",
  "settings.providers.note.anacondaDesktop": "เรียกใช้โมเดลที่ให้บริการในเครื่องโดย Anaconda Desktop",
  "settings.providers.tag.local": "ในเครื่อง",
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
