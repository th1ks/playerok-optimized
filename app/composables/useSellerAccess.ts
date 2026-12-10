import type { Viewer } from '~/composables/useViewer'

interface SellerCheck {
  id: string
  checkedAt: number
  publishBlockReasons: string[]
}

const pendingChecks = new WeakMap<object, { id: string; promise: Promise<SellerCheck> }>()
const acceptanceKey = 'sell-conditions-acceptance-by-viewer'

export const sellerTerms = [
  { id: 'accurate', description: 'Заполнить достоверную информацию о товаре', iconType: 'CONFIRMATION' },
  { id: 'deadline', description: 'Обработать заказ в течение 24 часов после оплаты', iconType: 'CONFIRMATION' },
  { id: 'chat', description: 'Общаться только через чат на сайте', iconType: 'CONFIRMATION' },
  { id: 'legal', description: 'Запрещено продавать товары, полученные нелегальным путем', iconType: 'RESTRICTION' },
  { id: 'payment', description: 'Запрещено получать оплату на прямые реквизиты', iconType: 'RESTRICTION' },
]

export function useSellerAccess() {
  const app = useNuxtApp()
  const current = useState<SellerCheck | null>('seller-access', () => null)
  const acceptedHere = useState<string[]>('seller-terms-accepted', () => [])

  function check(id: string, refresh = false): Promise<SellerCheck> {
    const snapshot = current.value
    if (!refresh && snapshot?.id === id && Date.now() - snapshot.checkedAt < 60_000) {
      return Promise.resolve(snapshot)
    }
    const active = pendingChecks.get(app)
    if (active?.id === id) return active.promise
    const promise: Promise<SellerCheck> = $fetch<{ publishBlockReasons?: string[] }>('/api/seller/eligibility', { retry: 0 })
      .then(result => {
        if (!Array.isArray(result.publishBlockReasons)) throw new Error('Проверка продавца недоступна')
        const next = { id, checkedAt: Date.now(), publishBlockReasons: result.publishBlockReasons }
        if (pendingChecks.get(app)?.promise === promise) current.value = next
        return next
      }).finally(() => {
        if (pendingChecks.get(app)?.promise === promise) pendingChecks.delete(app)
      })
    pendingChecks.set(app, { id, promise })
    return promise
  }

  function needsTerms(viewer: Viewer) {
    const cutoff = Date.parse('2024-12-20T00:00:00+03:00')
    if (viewer.lastItemCreatedAt && Date.parse(viewer.lastItemCreatedAt) >= cutoff) return false
    return !acceptedHere.value.includes(viewer.id) && !readAcceptance()[viewer.id]?.value
  }

  function acceptTerms(id: string) {
    if (!acceptedHere.value.includes(id)) acceptedHere.value.push(id)
    try {
      localStorage.setItem(acceptanceKey, JSON.stringify({
        ...readAcceptance(),
        [id]: { value: true, time: new Date().toISOString() },
      }))
    } catch {}
  }

  return { current, check, needsTerms, acceptTerms }
}

function readAcceptance(): Record<string, { value: boolean; time: string }> {
  try { return JSON.parse(localStorage.getItem(acceptanceKey) || '{}') ?? {} } catch { return {} }
}
