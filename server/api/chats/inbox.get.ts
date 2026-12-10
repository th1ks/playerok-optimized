import { chatIdPattern, isSupportChat, isSystemChat, type ChatThread } from '../../../shared/utils/chat'
import { chatService, loadChatCards, normalizeChatMessage, normalizeChatThread, requireChatSession, type ServiceChat, type ServiceMessage } from '../../utils/chatService'
import { cachedAccountRead, gql } from '../../utils/upstream'

type DealProblemPage = {
  deals: {
    edges: { node: { hasProblem: boolean; chat?: ChatThread | null } | null }[]
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  } | null
}

type UnreadChatPage = {
  chats: {
    edges: { node: ChatThread | null }[]
    pageInfo: { hasNextPage: boolean; endCursor: string | null }
  } | null
}

export default defineEventHandler(async event => {
  requireChatSession(event)
  const { chatId, cursor, thread, problems, unread } = getQuery(event)
  if (chatId !== undefined && (typeof chatId !== 'string' || !chatIdPattern.test(chatId))) throw createError({ statusCode: 400 })
  if (cursor !== undefined && (typeof cursor !== 'string' || cursor.length > 2000)) throw createError({ statusCode: 400 })
  if (problems !== undefined && (problems !== '1' || chatId || thread !== undefined)) throw createError({ statusCode: 400 })
  if (unread !== undefined && (unread !== '1' || chatId || thread !== undefined || problems !== undefined)) throw createError({ statusCode: 400 })
  if (unread === '1') {
    const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
    if (!viewer?.id) throw createError({ statusCode: 401 })
    const { chats } = await gql<UnreadChatPage>('chats', {
      pagination: { first: 24, after: cursor }, filter: { userId: viewer.id, unread: true },
    }, event)
    if (!chats) throw createError({ statusCode: 502, message: 'Не удалось загрузить непрочитанные чаты' })
    const items = chats.edges.flatMap(({ node }) =>
      node?.id && Number.isSafeInteger(node.unreadMessagesCounter) && node.unreadMessagesCounter > 0 ? [node] : [],
    )
    return { items, cursor: chats.pageInfo.hasNextPage ? chats.pageInfo.endCursor : null }
  }
  if (problems === '1') {
    const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
    if (!viewer?.id) throw createError({ statusCode: 401 })
    const { deals } = await gql<DealProblemPage>('dealProblemChats', {
      pagination: { first: 24, after: cursor }, filter: { userId: viewer.id, hasProblem: true },
    }, event)
    if (!deals) throw createError({ statusCode: 502, message: 'Не удалось загрузить сделки с открытыми проблемами' })
    const rows = new Map<string, ChatThread>()
    for (const { node } of deals.edges) {
      const chat = node?.chat
      if (node?.hasProblem && chat?.id && !isSystemChat(chat.type)) rows.set(chat.id, chat)
    }
    return { items: [...rows.values()], cursor: deals.pageInfo.hasNextPage ? deals.pageInfo.endCursor : null }
  }
  const query = new URLSearchParams({ limit: '24' })
  if (cursor) query.set('cursor', cursor)

  if (!chatId) {
    const result = await chatService<{ items: ServiceChat[]; nextCursor?: string }>(event, '/chats', 'GET', query)
    const cards = await loadChatCards(event, result.items)
    return { items: result.items.map(chat => normalizeChatThread(chat, cards)), cursor: result.nextCursor ?? null }
  }

  const path = `/chats/${chatId}`
  if (!cursor) query.set('limit', '10')
  const [history, chat] = await Promise.all([
    chatService<{ items: ServiceMessage[]; olderCursor?: string }>(event, `${path}/messages`, 'GET', query),
    cachedAccountRead(event, `chat-metadata:${chatId}`, 15_000, () => chatService<ServiceChat>(event, path)),
  ])
  const system = isSystemChat(chat?.type)
  const messages = system ? history.items.map(message => ({ ...message, refs: undefined, deal: undefined })) : history.items
  const cards = await loadChatCards(event, thread === '1' || isSupportChat(chat.type) ? [chat] : [], messages)
  return {
    items: messages.map(message => normalizeChatMessage(message, cards)), cursor: history.olderCursor ?? null,
    thread: thread === '1' ? normalizeChatThread(chat, cards) : undefined,
  }
})
