import { requireEditableListing } from '../../utils/editableListing'
import { manualListingChange } from '../../utils/manualListing'
import { gql, sessionToken, UpstreamGqlError } from '../../utils/upstream'

export default defineEventHandler(async event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const body = await readBody<{ slug?: string }>(event)
  const item = await requireEditableListing(event, body?.slug)
  try {
    const data = await manualListingChange(event, item.id, () => gql<{ removeItem?: { id: string } }>('removeItem', { id: item.id }, event),
      response => ({ stop: response.removeItem?.id === item.id }))
    if (data.removeItem?.id !== item.id) throw createError({ statusCode: 502, message: 'Playerok не подтвердил удаление товара' })
    return { userId: item.user!.id, username: item.user?.username }
  } catch (error) {
    if (error instanceof UpstreamGqlError) throw createError({ statusCode: 422, message: error.message })
    throw error
  }
})
