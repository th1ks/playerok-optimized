export const refundPeriods = {
  all: 'Всё время', '90d': '90 дней', '30d': '30 дней', '7d': '7 дней', today: 'Сегодня', custom: 'Свой период',
} as const
export type RefundPeriod = keyof typeof refundPeriods
export interface RefundRequest { period: RefundPeriod; from?: string; to?: string }
export interface RefundProgress {
  phase: 'idle' | 'collecting' | 'ready' | 'sending' | 'stopping' | 'stopped' | 'done' | 'error'
  run: string
  selection: RefundRequest | null
  updated: number
  found: number
  sent: number
  total: number
  uncertain: number
  error: string
}

export function refundBounds(input: RefundRequest, now = Date.now()) {
  if (!input || !Object.hasOwn(refundPeriods, input.period)) return null
  const day = 86_400_000
  const moscowOffset = 3 * 3_600_000
  if (input.period === 'custom') {
    const date = (value?: string) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN
      const time = Date.parse(value + 'T00:00:00Z')
      return Number.isFinite(time) && new Date(time).toISOString().startsWith(value + 'T') ? time - moscowOffset : NaN
    }
    const start = date(input.from), end = date(input.to)
    return start <= end ? { start, end: end + day - 1 } : null
  }
  const start = input.period === 'today' ? Math.floor((now + moscowOffset) / day) * day - moscowOffset :
    input.period === 'all' ? 0 : now - Number.parseInt(input.period, 10) * day
  return { start, end: Infinity }
}
