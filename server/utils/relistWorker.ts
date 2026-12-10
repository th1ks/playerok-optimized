import { listingWorkerGql, UpstreamGqlError } from './upstream'
import { type RelistRule, type RelistStore } from './relistStore'
import { notifyPublication } from './listingPublications'
import type { ListingSnapshot } from './listingTransitions'

interface Item {
  __typename?: string
  id: string; status: string; priority?: string | null; user?: { id: string }; price: number; rawPrice?: number
  updatedAt?: string; deletedAt?: string; mayBePublished?: boolean; obtainingType?: { id: string }
}
interface Option { id: string; type: string; period?: number; price: number }
const poll = 45_000
export const liveListingStatuses = new Set(['APPROVED', 'PENDING_MODERATION', 'PENDING_APPROVAL'])

export async function checkRelist(store: RelistStore, rule: RelistRule, read = listingWorkerGql) {
  let sending = false
  let readingItem = true
  try {
    const token = store.token(rule)
    const { item } = await read<{ item: Item | null }>(token, 'item', { id: rule.item })
    readingItem = false
    if (item?.__typename === 'ForeignItem') return store.finish(rule, 300_000, 'Обновите вход в аккаунт и включите настройку снова')
    if (!item || item.user?.id !== rule.owner || item.id !== rule.item || item.deletedAt ||
      ['REMOVED', 'DISCONTINUED', 'BLOCKED'].includes(item.status)) {
      store.db.prepare('DELETE FROM rules WHERE item=? AND lease=?').run(rule.item, rule.lease)
      return
    }
    if (item.status !== 'SOLD') {
      if (liveListingStatuses.has(item.status) && item.priority) {
        store.db.prepare(`UPDATE rules SET optionId=CASE WHEN priority=? THEN optionId ELSE '' END,
          period=CASE WHEN priority=? THEN period ELSE NULL END, priority=?, uncertain=0,
          lastSale=CASE WHEN lastSale='sold' THEN '' ELSE lastSale END WHERE item=? AND lease=?`)
          .run(item.priority, item.priority, item.priority, rule.item, rule.lease)
      }
      return store.finish(rule, poll, item.status === 'PENDING_STATUS_PAYMENT' ? 'Публикация ожидает оплаты' : '')
    }
    const sale = item.updatedAt || 'sold'
    if (rule.uncertain) return store.finish(rule, poll, 'Проверьте результат последней публикации')
    if (sale === rule.lastSale || Date.parse(sale) <= Date.parse(rule.lastSale)) return store.finish(rule, poll)
    if (item.mayBePublished === false) return store.finish(rule, poll, 'Playerok пока не разрешает повторную публикацию')
    const { itemPriorityStatuses } = await read<{ itemPriorityStatuses: Option[] }>(token, 'itemPriorityStatuses', {
      itemId: item.id, price: item.rawPrice ?? item.price,
    })
    const matches = itemPriorityStatuses.filter(option => option.type === (rule.priority || item.priority))
    const samePeriod = matches.filter(option => rule.period == null || option.period === rule.period)
    const option = matches.find(option => option.id === rule.optionId) || (samePeriod.length === 1 ? samePeriod[0] : undefined)
    if (!option) return store.finish(rule, poll, 'Предыдущий вариант размещения сейчас недоступен')
    const { validateItemData } = await read<{ validateItemData: boolean }>(token, 'validateItemData', {
      input: { itemId: item.id, obtainingTypeId: item.obtainingType?.id ?? null },
    })
    if (!validateItemData) return store.finish(rule, poll, 'Проверьте данные товара для повторной публикации')
    // Persist the attempt before sending. A lost response or process restart must not charge twice.
    const locked = store.db.prepare('UPDATE rules SET uncertain=1, lastSale=? WHERE item=? AND lease=? AND leaseUntil>? AND uncertain=0')
      .run(sale, rule.item, rule.lease, Date.now())
    if (!locked.changes) return
    sending = true
    const { publishItem } = await read<{ publishItem: ListingSnapshot | null }>(token, 'publishItem', { input: {
      itemId: item.id, priorityStatuses: [option.id], transactionProviderId: 'LOCAL',
    } })
    if (!publishItem?.id || !publishItem.status || publishItem.status === 'SOLD' || (publishItem.user && publishItem.user.id !== rule.owner)) {
      return store.finish(rule, poll, 'Playerok не подтвердил публикацию')
    }
    store.published(rule, publishItem.id, option.type, option.id, option.period ?? null, sale,
      publishItem.status === 'PENDING_STATUS_PAYMENT' ? 'Публикация ожидает оплаты' : '', Date.now() + poll)
    notifyPublication(publishItem, rule.item)
  } catch (error) {
    const failure = error as { statusCode?: number; data?: { retryAt?: number } }
    const code = error instanceof UpstreamGqlError ? error.errors[0]?.extensions?.code : undefined
    if (readingItem && (code === 'NOT_FOUND' || failure.statusCode === 404)) {
      store.db.prepare('DELETE FROM rules WHERE item=? AND lease=?').run(rule.item, rule.lease)
      return
    }
    if (failure.statusCode === 429 || code === 'TOO_MANY_REQUESTS') {
      const delay = Math.max(poll, (failure.data?.retryAt ?? Date.now() + 60_000) - Date.now())
      store.db.prepare('UPDATE rules SET due=max(due, ?) WHERE owner=?').run(Date.now() + delay, rule.owner)
      if (sending) store.db.prepare('UPDATE rules SET uncertain=0, lastSale=? WHERE item=? AND lease=?').run(rule.lastSale, rule.item, rule.lease)
      return store.finish(rule, delay, 'Playerok ограничил частоту запросов')
    }
    if (failure.statusCode === 401 || code === 'UNAUTHENTICATED') {
      return store.finish(rule, 300_000, 'Обновите вход в аккаунт и включите настройку снова')
    }
    if (sending && error instanceof UpstreamGqlError && ['BAD_USER_INPUT', 'INSUFFICIENT_FUNDS'].includes(code)) {
      store.db.prepare('UPDATE rules SET uncertain=0, lastSale=? WHERE item=? AND lease=?').run(rule.lastSale, rule.item, rule.lease)
      return store.finish(rule, 300_000, error.message)
    }
    store.finish(rule, poll, sending || rule.uncertain ? 'Проверьте результат последней публикации' : 'Не удалось проверить товар. Сервер повторит запрос.')
  }
}
