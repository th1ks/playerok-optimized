import { catalog, CATALOG_KINDS, type CatalogKind } from '../utils/upstream'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ kind?: CatalogKind; filter?: any; page?: any }>(event)
  const kind = (body?.kind || '') as CatalogKind
  if (!CATALOG_KINDS.includes(kind)) throw createError({ statusCode: 400, statusMessage: 'unknown catalog kind' })
  const filter = body?.filter || {}
  // feeds page by groups (category feed: 48 items for 8 groups, home feed: 20 items per group)
  const page = kind === 'count' ? null : kind === 'category-feed' ? { groups: 8, ...(body?.page || {}) } : kind === 'home-feed' ? { groups: 2, ...(body?.page || {}) } : { size: 24, ...(body?.page || {}) }
  return catalog(kind, filter, page, event)
})
