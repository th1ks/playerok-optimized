import { chatIdPattern } from '#shared/utils/chat'
import type { ChatDeal, DealDetails } from '#shared/utils/deal'

interface WarmDeal {
  session: string
  revision: string
  result: Promise<DealDetails | undefined>
  startedAt: number
}

// Retain visible deals for the open conversation, including a long reading session.
const warm = new Map<string, WarmDeal>()

export function useChatDealPrefetch(token: Ref<string | null | undefined>) {
  const { gql } = useApi()
  function prefetch(deal: ChatDeal) {
    const session = token.value
    const id = deal.id
    if (!import.meta.client || !session || !chatIdPattern.test(id)) return
    const revision = JSON.stringify([deal.status, deal.hasProblem, deal.testimonial, deal.statusExpirationDate])
    const previous = warm.get(id)
    if (previous?.session === session && previous.revision === revision) return previous.result
    warm.delete(id)
    if (warm.size >= 12) warm.delete(warm.keys().next().value!)
    let stale = false
    const result = gql<{ deal: DealDetails | null }>('deal', { id }, ({ response }) => {
      stale = response.headers.get('x-playerok-cache') === 'stale'
    }, AbortSignal.timeout(8_000)).then(data => {
      if (stale || token.value !== session || data.deal?.id !== id) return
      const item = data.deal.item
      const cover = !item?.isAttachmentsForbidden && item?.attachments?.[0]?.url
      if (cover) {
        const image = new Image()
        image.fetchPriority = 'low'
        image.src = imgSize(cover, 510, 680)
      }
      return data.deal
    }).catch(() => undefined)
    warm.set(id, { session, revision, result, startedAt: Date.now() })
    void result.then(data => { if (!data && warm.get(id)?.result === result) warm.delete(id) })
    return result
  }
  function take(id: string) {
    if (!import.meta.client) return
    const entry = warm.get(id)
    warm.delete(id)
    if (entry && entry.session === token.value) return entry
  }
  function discardExcept(id?: string) {
    for (const key of warm.keys()) if (key !== id) warm.delete(key)
  }
  if (import.meta.client) watch(token, () => warm.clear(), { flush: 'sync' })
  return { prefetch, take, discardExcept }
}
