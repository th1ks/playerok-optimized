import type { H3Event } from 'h3'
import { canEditListing, type EditableListing } from '../../shared/utils/editListing'
import { gql, sessionToken } from './upstream'

export async function requireEditableListing(event: H3Event, slug: unknown) {
  setHeader(event, 'cache-control', 'private, no-store')
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  if (typeof slug !== 'string' || !slug || slug.length > 256) throw createError({ statusCode: 400 })

  const [{ viewer }, { item }] = await Promise.all([
    gql<{ viewer: { id: string } | null }>('viewer', {}, event),
    gql<{ item: EditableListing | null }>('item', { slug }, event),
  ])
  if (!viewer) throw createError({ statusCode: 401 })
  if (!item || item.deletedAt || item.status === 'REMOVED') {
    throw createError({ statusCode: 404, message: 'Товар не найден' })
  }
  if (item.user?.id !== viewer.id) throw createError({ statusCode: 403, message: 'Можно редактировать только свои товары' })
  if (!canEditListing(item)) throw createError({ statusCode: 403, message: 'Товар недоступен для редактирования' })
  return item
}
