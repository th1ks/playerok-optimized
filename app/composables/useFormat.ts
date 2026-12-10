const nf = new Intl.NumberFormat('ru-RU')

export function formatPrice(v: number | null | undefined, currency = '₽') {
  if (v == null) return ''
  return nf.format(Math.round(v)).replace(/\u00a0/g, ' ') + ' ' + currency
}
export function formatNumber(v: number | null | undefined) {
  if (v == null) return ''
  return nf.format(Math.round(v)).replace(/\u00a0/g, ' ')
}
export function discountPercent(price: number, rawPrice: number) {
  if (!rawPrice || rawPrice <= price) return 0
  return Math.round((1 - price / rawPrice) * 100)
}
/** CDN URLs are signed and cannot be resized upstream: route them through our sharp-based resizer with a disk cache. */
export function imgSize(url: string | null | undefined, h: number, w?: number) {
  if (!url) return ''
  if (!/^https:\/\//.test(url)) return url
  const p = new URLSearchParams({ u: url })
  if (h) p.set('h', String(h))
  if (w) p.set('w', String(w))
  return '/api/img?' + p.toString()
}
export function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
/** Allow only harmless inline formatting in seller-provided HTML descriptions. */
export function sanitizeHtml(html: string) {
  if (!html) return ''
  const escaped = html
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return escaped
    .replace(/&lt;(\/?)(strong|b|u|i|em|br|s)\s*\/?&gt;/gi, '<$1$2>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="nofollow noopener">$1</a>')
    .replace(/\n/g, '<br>')
}

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
/** "Сегодня в 12:40", "Вчера в 09:15", "3 марта в 10:00", "3 марта 2024 г. в 10:00" — the original's calendar format. */
export function humanDate(iso: string, withTime = true) {
  const d = new Date(iso)
  if (Number.isNaN(+d)) return ''
  const now = new Date()
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0')
  const t = withTime ? ` в ${hh}:${mm}` : ''
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((day(now) - day(d)) / 86400000)
  if (diff === 0) return `Сегодня${t}`
  if (diff === 1) return `Вчера${t}`
  if (diff === -1) return `Завтра${t}`
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()} г.`
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${year}${t}`
}
/** "февраля 2024" — for "на Playerok с …". */
export function monthYear(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(+d)) return ''
  return `${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`
}
