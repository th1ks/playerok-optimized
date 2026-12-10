import { baseHeaders, expireAccountReads, gql, operation, rateLimitError, rememberListingTransition, sessionToken, UpstreamGqlError, UPSTREAM } from '../../utils/upstream'
import { validateSaleFields } from '../../../shared/utils/saleFields'
import { itemDescription } from '../../../shared/utils/itemDescription'

const imageType = /^image\/[a-z\d.+-]+$/i
const maxImageBytes = 10_000_000

export default defineEventHandler(async event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const size = Number(getHeader(event, 'content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > 10 * maxImageBytes + 256 * 1024) {
    throw createError({ statusCode: 413, statusMessage: 'Invalid upload size' })
  }
  setHeader(event, 'cache-control', 'private, no-store')
  const parts = await readMultipartFormData(event)
  const raw = parts?.find(part => part.name === 'input' && !part.filename)?.data
  const photos = parts?.filter(part => part.name === 'photos' && part.filename) ?? []
  if (!raw || raw.length > 128 * 1024 || photos.length > 10 ||
      photos.some(photo => !photo.type || !imageType.test(photo.type) || !photo.data.length || photo.data.length > maxImageBytes)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid item form' })
  }
  let input
  try { input = JSON.parse(raw.toString('utf8')) } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid item input' })
  }
  if (typeof input?.description === 'string') input.description = itemDescription(input.description, 'save').html
  const fields = validateSaleFields(input, 10)
  if (Object.keys(fields).length) {
    throw createError({ statusCode: 422, statusMessage: 'Проверьте поля товара', data: { fields } })
  }
  const { gameCategoryId, obtainingTypeId, attributes, name, description, price, dataFields, comment } = input
  const variables = {
    input: { gameCategoryId, obtainingTypeId, attributes, name: name.trim(), description, price, dataFields, comment },
    showForbiddenImage: false,
  }

  try {
    if (!photos.length) return { data: await gql('createItem', variables, event) }

    const form = new FormData()
    form.set('operations', JSON.stringify({
      operationName: 'createItem',
      query: operation('createItem').body,
      variables: { ...variables, attachments: photos.map(() => null) },
    }))
    form.set('map', JSON.stringify(Object.fromEntries(photos.map((_, index) => [index, [`variables.attachments.${index}`]]))))
    photos.forEach((photo, index) => {
      form.set(String(index), new Blob([Uint8Array.from(photo.data)], { type: photo.type }), photo.filename)
    })
    const response = await fetch(UPSTREAM.graphql, {
      method: 'POST',
      headers: baseHeaders(event, {
        'apollo-require-preflight': 'true',
        'apollographql-client-name': 'web',
        'x-gql-op': 'createItem',
        'x-gql-path': '/sell',
      }),
      body: form,
      signal: AbortSignal.timeout(50_000),
    })
    if (response.status === 429) throw rateLimitError(response)
    const result = await response.json().catch(() => null)
    if (!result || (!result.data && !Array.isArray(result.errors))) {
      throw createError({ statusCode: 502, statusMessage: 'Playerok did not return an item' })
    }
    if (response.ok && result.data?.createItem?.id) {
      expireAccountReads(event)
      rememberListingTransition(event, result.data.createItem)
    }
    return result
  } catch (error) {
    if (error instanceof UpstreamGqlError) return { errors: error.errors }
    throw error
  }
})
