import { chatIdPattern } from '../../../shared/utils/chat'
import { gql, sessionToken, UpstreamGqlError } from '../../utils/upstream'

interface SellerItem {
  id: string
  user?: { id: string }
  priority?: string | null
  keepInSale?: boolean | null
  keepInSaleAvailable?: boolean | null
}

function setting(item: SellerItem) {
  if (item.keepInSale === undefined) throw createError({ statusCode: 502, message: 'Playerok не вернул настройку товара' })
  return {
    enabled: item.keepInSale === true,
    notice: !item.keepInSale && !item.keepInSaleAvailable ? 'Для этого товара Playerok не предлагает автоматическое перевыставление.' : '',
    priority: item.priority ?? '',
  }
}

export default defineEventHandler(async event => {
  setHeader(event, 'cache-control', 'private, no-store')
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const method = getMethod(event)
  if (method !== 'GET' && method !== 'PUT') throw createError({ statusCode: 405 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const input = method === 'GET' ? getQuery(event) : await readBody(event)
  const id = input?.itemId
  if (typeof id !== 'string' || !chatIdPattern.test(id) || (method === 'PUT' && typeof input.enabled !== 'boolean')) {
    throw createError({ statusCode: 400 })
  }
  try {
    const [{ viewer }, { item }] = await Promise.all([
      gql<{ viewer: { id: string } | null }>('viewer', {}, event),
      gql<{ item: SellerItem | null }>('item', { id }, event),
    ])
    if (!viewer) throw createError({ statusCode: 401 })
    if (!item || item.id !== id || item.user?.id !== viewer.id) throw createError({ statusCode: 403 })
    if (method === 'GET') return setting(item)
    if (input.enabled && !item.keepInSaleAvailable && !item.keepInSale) {
      throw createError({ statusCode: 409, message: 'Для этого товара автоматическое перевыставление недоступно' })
    }
    const { updateItem } = await gql<{ updateItem: SellerItem | null }>('updateItem', { input: { id, keepInSale: input.enabled } }, event)
    if (updateItem?.id !== id || updateItem.keepInSale !== input.enabled) {
      throw createError({ statusCode: 502, message: 'Playerok не подтвердил изменение настройки' })
    }
    return setting(updateItem)
  } catch (error) {
    if (error instanceof UpstreamGqlError) throw createError({ statusCode: 422, message: error.message })
    throw error
  }
})
