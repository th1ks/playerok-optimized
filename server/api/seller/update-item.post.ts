import { itemDescription } from '../../../shared/utils/itemDescription'
import { validateListingChanges, type EditableListing, type ListingChanges } from '../../../shared/utils/editListing'
import { requireEditableListing } from '../../utils/editableListing'
import { baseHeaders, expireAccountReads, gql, operation, rateLimitError, rememberItemStatus, sessionToken, UpstreamGqlError, UPSTREAM } from '../../utils/upstream'

const maxImageBytes = 10_000_000
const invalidForm = () => createError({ statusCode: 400, message: 'Некорректные данные товара' })

export default defineEventHandler(async event => {
  setHeader(event, 'cache-control', 'private, no-store')
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  const size = Number(getHeader(event, 'content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > 10 * maxImageBytes + 256 * 1024) {
    throw createError({ statusCode: 413, message: 'Слишком большой объём данных' })
  }
  const parts = await readMultipartFormData(event)
  const raw = parts?.find(part => part.name === 'input' && !part.filename)?.data
  const photos = parts?.filter(part => part.name === 'photos' && part.filename) ?? []
  if (!raw || raw.length > 128 * 1024 || photos.length > 10 ||
      photos.some(photo => !/^image\/[a-z\d.+-]+$/i.test(photo.type ?? '') || !photo.data.length || photo.data.length > maxImageBytes)) {
    throw invalidForm()
  }
  let formInput
  try { formInput = JSON.parse(raw.toString('utf8')) } catch { throw invalidForm() }
  const item = await requireEditableListing(event, formInput?.slug)
  const changes = readChanges(formInput?.changes, item)
  const fields = validateListingChanges(changes, item)
  const kept = (item.attachments?.length ?? 0) - (changes.removedAttachments?.length ?? 0)
  if (kept + photos.length > 10) fields.photos = 'Максимум 10 фото'
  if (changes.removedAttachments?.length && kept + photos.length === 0) fields.photos = 'Оставьте хотя бы одно фото'
  if (Object.keys(fields).length) throw createError({ statusCode: 422, message: 'Проверьте поля товара', data: { fields } })

  const variables = { input: { ...changes, id: item.id }, showForbiddenImage: false }
  let result: { data?: { updateItem?: EditableListing }; errors?: { message?: string }[] }
  try {
    if (!photos.length) {
      result = { data: await gql('updateItem', variables, event) }
    } else {
      const upload = new FormData()
      upload.set('operations', JSON.stringify({
        operationName: 'updateItem',
        query: operation('updateItem').body,
        variables: { ...variables, addedAttachments: photos.map(() => null) },
      }))
      upload.set('map', JSON.stringify(Object.fromEntries(photos.map((_, index) => [index, [`variables.addedAttachments.${index}`]]))))
      photos.forEach((photo, index) => {
        upload.set(String(index), new Blob([Uint8Array.from(photo.data)], { type: photo.type }), photo.filename)
      })
      const response = await fetch(UPSTREAM.graphql, {
        method: 'POST',
        headers: baseHeaders(event, {
          'apollo-require-preflight': 'true',
          'apollographql-client-name': 'web',
          'x-gql-op': 'updateItem',
          'x-gql-path': `/products/${encodeURIComponent(item.slug)}/edit`,
        }),
        body: upload,
        signal: AbortSignal.timeout(50_000),
      })
      if (response.status === 429) throw rateLimitError(response)
      result = await response.json().catch(() => ({})) ?? {}
      if (response.ok && result.data?.updateItem?.id) expireAccountReads(event)
    }
  } catch (error) {
    if (error instanceof UpstreamGqlError) result = { errors: error.errors }
    else throw error
  }
  const updated = result.data?.updateItem
  if (!updated || updated.id !== item.id) {
    const message = result.errors?.find(error => error.message)?.message
    throw createError({ statusCode: message ? 422 : 502, message: message || 'Не удалось сохранить товар' })
  }
  // The mutation can acknowledge the write before its item fragment reflects it.
  const saved = {
    ...updated,
    name: changes.name ?? updated.name,
    description: changes.description ?? updated.description,
  }
  const { comment, dataFields, ...display } = saved
  rememberItemStatus(event, saved.id, saved, 8_000)
  return display
})

function readChanges(raw: unknown, item: EditableListing): ListingChanges {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalidForm()
  const requested = raw as Record<string, unknown>
  const changes: ListingChanges = {}
  for (const field of ['name', 'description', 'comment'] as const) {
    const value = requested[field]
    if (value === undefined) continue
    if (typeof value !== 'string') throw invalidForm()
    changes[field] = field === 'description' ? itemDescription(value, 'save').html : value.trim()
  }
  for (const field of ['price', 'rawPrice'] as const) {
    const value = requested[field]
    if (value === undefined) continue
    if (typeof value !== 'number' || (field === 'rawPrice' && item.sellerType !== 'OFFICIAL')) throw invalidForm()
    changes[field] = value
  }
  if (requested.attributes !== undefined) {
    if (!requested.attributes || typeof requested.attributes !== 'object' || Array.isArray(requested.attributes)) throw invalidForm()
    changes.attributes = requested.attributes as Record<string, unknown>
  }
  if (Object.hasOwn(requested, 'obtainingTypeId')) {
    throw createError({ statusCode: 422, message: 'Способ получения товара изменить нельзя' })
  }
  if (requested.dataFields !== undefined) {
    if (!Array.isArray(requested.dataFields) || requested.dataFields.some(field =>
      typeof field?.fieldId !== 'string' || typeof field.value !== 'string')) throw invalidForm()
    changes.dataFields = requested.dataFields.map(({ fieldId, value }) => ({ fieldId, value }))
  }
  if (changes.comment) changes.dataFields = []
  if (requested.removedAttachments !== undefined) {
    const photoIds = new Set(item.attachments?.map(photo => photo.id))
    if (!Array.isArray(requested.removedAttachments) ||
        requested.removedAttachments.some(id => typeof id !== 'string' || !photoIds.has(id))) throw invalidForm()
    changes.removedAttachments = [...new Set<string>(requested.removedAttachments)]
  }
  return changes
}
