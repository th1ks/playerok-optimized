import { createHash } from 'node:crypto'
import { chatIdPattern, chatImageLimit, chatTextLimit, isNotificationChat, isSupportChat, type ChatMessage } from '../../../shared/utils/chat'
import { chatMarkup } from '../../../shared/utils/chatMarkup'
import { baseHeaders, gql, operation, rateLimitError, sessionToken, UpstreamGqlError, UPSTREAM } from '../../utils/upstream'
import { chatService, type ServiceChat } from '../../utils/chatService'

const sends = new Map<string, { fingerprint: string; expires: number; result: Promise<ChatMessage> }>()
const receiptTtl = 30 * 60_000

export default defineEventHandler(async event => {
  const token = sessionToken(event)
  if (!token) throw createError({ statusCode: 401 })
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
  setHeader(event, 'cache-control', 'private, no-store')

  const size = Number(getHeader(event, 'content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > chatImageLimit + 32_000) throw createError({ statusCode: 413 })
  const fields = await readMultipartFormData(event)
  const field = (name: string) => fields?.find(part => part.name === name && !part.filename)?.data.toString('utf8') ?? ''
  const chatId = field('chatId')
  const requestId = field('requestId')
  const rawText = field('text').replace(/\r\n?/g, '\n').trim()
  const content = rawText.length <= chatTextLimit ? chatMarkup(rawText, 'save') : undefined
  const text = content?.text.trim() ? content.html : ''
  const files = fields?.filter(part => part.name === 'image' && part.filename) ?? []
  const photo = files[0]
  if (!chatIdPattern.test(chatId) || !chatIdPattern.test(requestId) || !content || text.length > chatTextLimit ||
      (!text && !photo) || files.length > 1 || (photo && (!/^image\/(?:png|jpeg|webp|gif)$/i.test(photo.type ?? '') || !photo.data.length || photo.data.length > chatImageLimit))) {
    throw createError({ statusCode: 422, message: 'Проверьте текст или изображение сообщения' })
  }

  const key = createHash('sha256').update(token).update(chatId).update(requestId).digest('hex')
  const fingerprint = createHash('sha256').update(JSON.stringify([text, photo?.type])).update(photo?.data ?? '').digest('hex')
  const now = Date.now()
  for (const [id, send] of sends) if (send.expires <= now) sends.delete(id)
  const previous = sends.get(key)
  if (previous) {
    if (previous.fingerprint !== fingerprint) throw createError({ statusCode: 409, message: 'Сообщение изменилось после отправки' })
    return { message: await previous.result }
  }

  async function send() {
    const chat = await chatService<ServiceChat>(event, `/chats/${chatId}`)
    let maySend = !isNotificationChat(chat.type) && chat.viewerIsParticipant !== false
    if (isSupportChat(chat.type) && chat.viewerIsParticipant === false) {
      const { viewer } = await gql<{ viewer: { id: string; supportChatId?: string } | null }>('viewer', {}, event)
      maySend = !!viewer && (viewer.supportChatId === chatId || viewer.id === chat.ownerUserId)
    }
    if (!maySend) {
      throw createError({ statusCode: 403, message: 'В этом чате отправка сообщений недоступна' })
    }
    const imagesIds = photo ? [await uploadImage()] : undefined
    try {
      const { createChatMessage } = await gql<{ createChatMessage?: ChatMessage }>('createChatMessage', {
        input: { chatId, text, ...(imagesIds ? { imagesIds } : {}) },
      }, event)
      if (createChatMessage?.id) return createChatMessage
    } catch (error) {
      if (error instanceof UpstreamGqlError) throw createError({ statusCode: 422, message: error.message })
      const status = (error as { statusCode?: number }).statusCode
      if (status && status >= 400 && status < 500 && status !== 408) throw error
    }
    throw createError({
      statusCode: 502, message: 'Отправка не подтверждена. Проверьте историю чата.',
      data: { delivery: 'unknown' },
    })
  }

  async function uploadImage() {
    if (!photo) return ''
    const operationName = 'uploadChatImageIntoTemporaryStore'
    const form = new FormData()
    form.set('operations', JSON.stringify({
      operationName, query: operation(operationName).body,
      variables: { file: null, input: { chatId, clientAttachmentId: requestId } },
    }))
    form.set('map', JSON.stringify({ 0: ['variables.file'] }))
    form.set('0', new Blob([Uint8Array.from(photo.data)], { type: photo.type }), photo.filename)
    const response = await fetch(UPSTREAM.graphql, {
      method: 'POST',
      headers: baseHeaders(event, { 'apollo-require-preflight': 'true', 'apollographql-client-name': 'web', 'x-gql-op': operationName }),
      body: form, signal: AbortSignal.timeout(18_000),
    }).catch(() => null)
    if (response?.status === 429) throw rateLimitError(response)
    const result = await response?.json().catch(() => null)
    const imageId = result?.data?.uploadChatImageIntoTemporaryStore?.id
    if (!response?.ok || typeof imageId !== 'string') throw createError({ statusCode: 422, message: 'Не удалось загрузить изображение' })
    return imageId
  }

  const result = send()
  sends.set(key, { fingerprint, result, expires: now + receiptTtl })
  void result.catch((error: { statusCode?: number }) => {
    if (error.statusCode && error.statusCode < 500 && error.statusCode !== 408) sends.delete(key)
  })
  return { message: await result }
})
