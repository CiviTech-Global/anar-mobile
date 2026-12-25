export type Lang = 'fa' | 'en'
export type T = Record<Lang, string>
export interface Lens { mp: number; role: 'main' | 'tele' | 'wide' }
export interface Device {
  id: string; brand: string; name: string; kind: 'phone' | 'watch'; tier: 'flagship' | 'mid' | 'entry'; isNew: boolean
  mm: [h: number, w: number, t: number]; g: number
  inch: number; px: [number, number]; ppi: number; hz: number | null; nits: number | null; panel: string
  chip: string; ram: string; storage: string; lenses: Lens[]; front: number | null
  mah: number | null; hours?: number; wired: number | null; wireless: number | null; os: string; ip: string | null
  tone: 'sky' | 'peach' | 'mint' | 'sun' | 'lilac' | 'leaf' | 'aqua'; span: number; blurb: T; sources: [string, string][]
}

// null means no source we checked gives the figure. It is shown as "not published", never guessed.
export const DEVICES: Device[] = [
  {
    id: 'mate', brand: 'Huawei', name: 'Mate 90 Air', kind: 'phone', tier: 'flagship', isNew: true, mm: [165, 81.4, 6.6], g: 208,
    inch: 7.0, px: [2760, 1320], ppi: 437, hz: 120, nits: null, panel: 'OLED', chip: 'Kirin 9020', ram: '12', storage: '256 / 512',
    lenses: [{ mp: 50, role: 'main' }, { mp: 12, role: 'tele' }, { mp: 8, role: 'wide' }], front: 10.7, mah: 6500, wired: 66, wireless: null, os: 'HarmonyOS', ip: null,
    tone: 'sky', span: 7, blurb: { fa: 'نمایشگر هفت اینچی در بدنه‌ای به ضخامت ۶٫۶ میلی‌متر.', en: 'A seven-inch display in a body 6.6 mm thin.' },
    sources: [['Notebookcheck', 'https://www.notebookcheck.net/Huawei-Mate-90-Air-Reviews-and-Specs.1484133.0.html'], ['Notebookcheck News', 'https://notebookcheck.net/Huawei-unveils-Mate-90-Air-with-6-500-mAh-battery-and-7-inch-display-in-ultra-thin-body.1458810.0.html']],
  },
  {
    id: 'honor', brand: 'Honor', name: 'Honor 700', kind: 'phone', tier: 'mid', isNew: true, mm: [156, 74.7, 7.96], g: 211,
    inch: 6.57, px: [2728, 1264], ppi: 458, hz: 120, nits: 8000, panel: 'OLED', chip: 'Snapdragon 8s Gen 4', ram: '12 / 16', storage: '256 / 512',
    lenses: [{ mp: 200, role: 'main' }, { mp: 50, role: 'tele' }, { mp: 12, role: 'wide' }], front: 50, mah: 9000, wired: 80, wireless: null, os: 'MagicOS 11', ip: 'IP68 / IP69',
    tone: 'peach', span: 5, blurb: { fa: 'نمایشگر دوم در پشت گوشی و باتری ۹۰۰۰ میلی‌آمپرساعتی.', en: 'A second display on the back and a 9,000 mAh battery.' },
    sources: [['Beebom', 'https://gadgets.beebom.com/news/honor-700-series-launches-china-key-specs-price'], ['GSMchoice', 'https://www.gsmchoice.com/en/catalogue/honor/700/'], ['Nokiamob', 'https://nokiamob.net/2026/11/23/honor-700-series-launches-with-rear-displays-200mp-cameras-and-huge-batteries/']],
  },
  {
    id: 'osta', brand: 'Huawei', name: 'Osta O1 Pro', kind: 'phone', tier: 'mid', isNew: true, mm: [144.1, 87, 6.7], g: 200,
    inch: 6.39, px: [2232, 1320], ppi: 406, hz: 120, nits: null, panel: 'OLED', chip: 'Kirin 9030S', ram: '12 / 16', storage: '256 / 512 / 1024',
    lenses: [{ mp: 200, role: 'main' }, { mp: 50, role: 'tele' }], front: 50, mah: 7000, wired: 66, wireless: 50, os: 'HarmonyOS 7', ip: null,
    tone: 'mint', span: 4, blurb: { fa: 'کوتاه و پهن، با نمایشگر ۵ به ۳ که مثل دفترچه در دست می‌نشیند.', en: 'Short and wide: a 5:3 screen that sits in the hand like a notebook.' },
    sources: [['Notebookcheck', 'https://www.notebookcheck.net/Huawei-Osta-O1-Pro-Reviews-and-Specs.1484297.0.html'], ['Huawei Central', 'https://www.huaweicentral.com/huawei-osta-o1-pro-full-phone-specifications/amp/']],
  },
  {
    id: 'choice', brand: 'Honor', name: 'Choice T20', kind: 'phone', tier: 'entry', isNew: true, mm: [168.3, 78.3, 8.8], g: 213,
    inch: 6.78, px: [1576, 720], ppi: 256, hz: 90, nits: 600, panel: 'IPS LCD', chip: 'Unisoc T615', ram: '4', storage: '64',
    lenses: [{ mp: 13, role: 'main' }], front: 5, mah: 7000, wired: 15, wireless: null, os: 'Android 16', ip: null,
    tone: 'sun', span: 4, blurb: { fa: 'اقتصادی، با باتری بزرگ و جک هدفون. فقط یک دوربین واقعی دارد.', en: 'Affordable, with a big battery and a headphone jack. Only one of its rings is a camera.' },
    sources: [['TechSpecs', 'https://www.techspecs.info/honor-choice-t20/'], ['TechNave', 'https://technave.com/gadget/Honor-Choice-T20-Price-in-Malaysia-Spec-47861.html']],
  },
  {
    id: 'ultra', brand: 'Samsung', name: 'Galaxy S25 Ultra', kind: 'phone', tier: 'flagship', isNew: false, mm: [162.8, 77.6, 8.2], g: 218,
    inch: 6.9, px: [3120, 1440], ppi: 498, hz: 120, nits: 2600, panel: 'AMOLED', chip: 'Snapdragon 8 Elite', ram: '12 / 16', storage: '256 / 512 / 1024',
    lenses: [{ mp: 200, role: 'main' }, { mp: 50, role: 'tele' }, { mp: 10, role: 'tele' }, { mp: 50, role: 'wide' }], front: 12, mah: 5000, wired: 45, wireless: 15, os: 'One UI 7', ip: 'IP68',
    tone: 'lilac', span: 4, blurb: { fa: 'چهار دوربین با دو زوم اپتیکال و تیزترین نمایشگر این مجموعه.', en: 'Four cameras, two optical zooms and the sharpest display here.' },
    sources: [['Wikipedia', 'https://en.wikipedia.org/wiki/Samsung_Galaxy_S25']],
  },
  {
    id: 'poco', brand: 'Xiaomi', name: 'Poco X7 Pro', kind: 'phone', tier: 'mid', isNew: false, mm: [160.75, 75.24, 8.29], g: 195,
    inch: 6.67, px: [2712, 1220], ppi: 446, hz: 120, nits: 3200, panel: 'AMOLED', chip: 'Dimensity 8400-Ultra', ram: '8 / 12', storage: '256 / 512',
    lenses: [{ mp: 50, role: 'main' }, { mp: 8, role: 'wide' }], front: 20, mah: 6000, wired: 90, wireless: null, os: 'HyperOS 2', ip: null,
    tone: 'leaf', span: 5, blurb: { fa: 'سبک‌ترین گوشی این مجموعه، با سریع‌ترین شارژ.', en: 'The lightest phone here, and the fastest to charge.' },
    sources: [['Poco', 'https://www.po.co/global/product/poco-x7-pro/specs/']],
  },
  {
    id: 'watch', brand: 'Apple', name: 'Watch Series 10', kind: 'watch', tier: 'flagship', isNew: false, mm: [46, 39, 9.7], g: 36.4,
    inch: 1.99, px: [496, 416], ppi: 326, hz: null, nits: 2000, panel: 'LTPO OLED', chip: 'S10', ram: '', storage: '64',
    lenses: [], front: null, mah: null, hours: 18, wired: null, wireless: null, os: 'watchOS 11', ip: '50 m / IP6X',
    tone: 'aqua', span: 7, blurb: { fa: 'ساعتی ۳۶ گرمی با نمایشگر همیشه‌روشن و مقاومت تا عمق ۵۰ متر.', en: 'A 36-gram watch with an always-on display, water-resistant to 50 metres.' },
    sources: [['Apple', 'https://support.apple.com/en-us/121202']],
  },
]
export const byId = (id: string) => DEVICES.find(d => d.id === id)
export const PHONES = DEVICES.filter(d => d.kind === 'phone')

export const num = (n: number, l: Lang, digits = 2) => new Intl.NumberFormat(l === 'fa' ? 'fa-IR' : 'en-GB', { maximumFractionDigits: digits }).format(n)
const list = (s: string, l: Lang) => s.split(' / ').map(x => num(+x, l)).join(' / ').replace(num(1024, l), l === 'fa' ? '۱ ترابایت' : '1 TB')

const U = {
  inch: { fa: 'اینچ', en: 'in' }, hz: { fa: 'هرتز', en: 'Hz' }, nits: { fa: 'نیت', en: 'nits' }, mm: { fa: 'میلی‌متر', en: 'mm' }, g: { fa: 'گرم', en: 'g' }, mah: { fa: 'میلی‌آمپرساعت', en: 'mAh' },
  w: { fa: 'وات', en: 'W' }, mp: { fa: 'مگاپیکسل', en: 'MP' }, gb: { fa: 'گیگابایت', en: 'GB' }, ppi: { fa: 'پیکسل در اینچ', en: 'ppi' }, h: { fa: 'ساعت استفاده', en: 'hours of use' },
  none: { fa: 'منتشر نشده', en: 'Not published' }, noneHere: { fa: 'ندارد', en: 'None' },
} satisfies Record<string, T>
const ROLE: Record<Lens['role'], T> = { main: { fa: 'اصلی', en: 'main' }, tele: { fa: 'تله‌فوتو', en: 'telephoto' }, wide: { fa: 'فوق‌عریض', en: 'ultrawide' } }

export interface Row { key: string; label: T; value: (d: Device, l: Lang) => string; best?: (d: Device) => number | null; low?: boolean }
const u = (n: number | null, k: keyof typeof U, l: Lang) => (n === null ? U.none[l] : `${num(n, l)} ${U[k][l]}`)
export const ROWS: Row[] = [
  { key: 'screen', label: { fa: 'نمایشگر', en: 'Display' }, value: (d, l) => `${u(d.inch, 'inch', l)}، ${d.panel}`.replace('،', l === 'fa' ? '،' : ',') },
  { key: 'ppi', label: { fa: 'تراکم پیکسل', en: 'Pixel density' }, value: (d, l) => u(d.ppi, 'ppi', l), best: d => d.ppi },
  { key: 'hz', label: { fa: 'نرخ تازه‌سازی', en: 'Refresh rate' }, value: (d, l) => u(d.hz, 'hz', l), best: d => d.hz },
  { key: 'nits', label: { fa: 'اوج روشنایی', en: 'Peak brightness' }, value: (d, l) => u(d.nits, 'nits', l), best: d => d.nits },
  { key: 't', label: { fa: 'ضخامت', en: 'Thickness' }, value: (d, l) => u(d.mm[2], 'mm', l), best: d => d.mm[2], low: true },
  { key: 'g', label: { fa: 'وزن', en: 'Weight' }, value: (d, l) => u(d.g, 'g', l), best: d => d.g, low: true },
  { key: 'chip', label: { fa: 'پردازنده', en: 'Processor' }, value: d => `<bdi>${d.chip}</bdi>` },
  { key: 'ram', label: { fa: 'حافظهٔ رم', en: 'Memory' }, value: (d, l) => (d.ram ? `${list(d.ram, l)} ${U.gb[l]}` : U.none[l]) },
  { key: 'storage', label: { fa: 'فضای ذخیره', en: 'Storage' }, value: (d, l) => { const s = list(d.storage, l); return /TB|ترا/.test(s) ? s.replace(' / 1 TB', ' GB / 1 TB').replace(' / ۱ ترابایت', ' گیگابایت / ۱ ترابایت') : `${s} ${U.gb[l]}` } },
  { key: 'cam', label: { fa: 'دوربین پشت', en: 'Rear cameras' }, value: (d, l) => (d.lenses.length ? d.lenses.map(c => `${u(c.mp, 'mp', l)} ${ROLE[c.role][l]}`).join('<br>') : U.noneHere[l]) },
  { key: 'front', label: { fa: 'دوربین جلو', en: 'Front camera' }, value: (d, l) => (d.front === null ? U.noneHere[l] : u(d.front, 'mp', l)), best: d => d.front },
  { key: 'mah', label: { fa: 'باتری', en: 'Battery' }, value: (d, l) => (d.hours ? u(d.hours, 'h', l) : u(d.mah, 'mah', l)), best: d => d.mah },
  { key: 'wired', label: { fa: 'شارژ با سیم', en: 'Wired charging' }, value: (d, l) => u(d.wired, 'w', l), best: d => d.wired },
  { key: 'wireless', label: { fa: 'شارژ بی‌سیم', en: 'Wireless charging' }, value: (d, l) => u(d.wireless, 'w', l), best: d => d.wireless },
  { key: 'ip', label: { fa: 'مقاومت در برابر آب', en: 'Water resistance' }, value: (d, l) => (d.ip ? `<bdi>${d.ip}</bdi>` : U.none[l]) },
  { key: 'os', label: { fa: 'سیستم‌عامل', en: 'Software' }, value: d => `<bdi>${d.os}</bdi>` },
]
export const glance = (d: Device, l: Lang) => [u(d.inch, 'inch', l), d.hours ? u(d.hours, 'h', l) : u(d.mah, 'mah', l), u(d.g, 'g', l)]

/** -1 when a wins, 1 when b wins, 0 when equal or either figure is unpublished. */
export function winner(r: Row, a: Device, b: Device) {
  const x = r.best?.(a) ?? null, y = r.best?.(b) ?? null
  return x === null || y === null || x === y ? 0 : (x > y) !== !!r.low ? -1 : 1
}
