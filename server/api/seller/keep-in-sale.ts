import { chatIdPattern } from '../../../shared/utils/chat'
import { gql, sessionToken } from '../../utils/upstream'
import { relistStore } from '../../utils/relistStore'
import { liveListingStatuses } from '../../utils/relistWorker'

export default defineEventHandler(async event => {
  const token = sessionToken(event)
  if (!token) throw createError({ statusCode: 401 })
  setHeader(event, 'cache-control', 'private, no-store')
  const method = getMethod(event)
  if (method !== 'GET' && method !== 'PUT') throw createError({ statusCode: 405 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const input = method === 'GET' ? getQuery(event) : await readBody(event)
  const id = input?.itemId
  if (typeof id !== 'string' || !chatIdPattern.test(id) || (method === 'PUT' && typeof input.enabled !== 'boolean')) {
    throw createError({ statusCode: 400 })
  }
  const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
  if (!viewer) throw createError({ statusCode: 401 })
  const store = relistStore()
  if (method === 'PUT' && input.enabled) {
    const { item } = await gql<{ item: { id: string; user?: { id: string }; status: string; priority?: string; deletedAt?: string } | null }>('item', { id }, event)
    if (!item || item.id !== id || item.user?.id !== viewer.id) throw createError({ statusCode: 403 })
    if (item.deletedAt || !(liveListingStatuses.has(item.status) || item.status === 'DRAFT' || store.rule(id)?.enabled)) {
      throw createError({ statusCode: 409, message: 'В этом статусе автоматическое выставление недоступно' })
    }
    store.enable(id, viewer.id, token, item.priority || '')
  } else if (method === 'PUT') store.disable(id, viewer.id)
  const rule = store.rule(id)
  return rule?.enabled && rule.owner === viewer.id ? { enabled: true, notice: rule.notice, priority: rule.priority } : { enabled: false, notice: '', priority: '' }
})
