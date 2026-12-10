import { fillProfileItemPositions, gql, sessionToken, UpstreamGqlError } from '../utils/upstream'
import { PROFILE_ITEM_STATUS_ACTIVE } from '../../shared/utils/profileStatuses'
import { chatIdPattern } from '../../shared/utils/chat'
import { minimumWithdrawalMessage, validWithdrawalAmount } from '../../shared/utils/withdrawal'
import { manualListingChange } from '../utils/manualListing'

const userChatOperations = new Set(['chats', 'chat', 'chatMessages', 'markChatAsRead', 'toggleChatBookmark'])

export default defineEventHandler(async (event) => {
  const body = await readBody<{ operationName: string; variables?: Record<string, any> }>(event)
  if (!body?.operationName) throw createError({ statusCode: 400, statusMessage: 'operationName required' })
  const { operationName, variables = {} } = body
  if (['updateItem', 'removeItem', 'createChatMessage', 'updateDeal', 'reportDealProblem',
    'resolveDealProblem', 'createTestimonial', 'updateTestimonial', 'dealProblemChats'].includes(operationName)) throw createError({ statusCode: 403 })
  try {
    setHeader(event, 'cache-control', 'private, no-store')
    if (operationName === 'requestWithdrawal' && !validWithdrawalAmount(variables?.input?.value)) {
      throw createError({ statusCode: 422, data: { message: minimumWithdrawalMessage } })
    }
    if (operationName === 'deal') {
      if (!sessionToken(event)) throw createError({ statusCode: 401 })
      if (typeof variables.id !== 'string' || !chatIdPattern.test(variables.id)) throw createError({ statusCode: 400 })
      variables.hasSupportAccess = false
      variables.showForbiddenImage = false
    }
    if (userChatOperations.has(operationName)) {
      if (!sessionToken(event)) throw createError({ statusCode: 401 })
      if (getHeader(event, 'origin') && getHeader(event, 'origin') !== getRequestURL(event).origin) throw createError({ statusCode: 403 })
      const chatId = operationName === 'chat' ? variables.id : operationName === 'chatMessages' ? variables.filter?.chatId :
        operationName === 'markChatAsRead' ? variables.input?.chatId : variables.chatId
      if (operationName !== 'chats' && (typeof chatId !== 'string' || !chatIdPattern.test(chatId))) throw createError({ statusCode: 400 })
      variables.hasSupportAccess = false
      variables.showForbiddenImage = false
    }
    const activeProfile = operationName === 'profileItems'
    const userId = variables.filter?.userId
    const statuses = activeProfile && Array.isArray(variables.filter?.status)
      ? PROFILE_ITEM_STATUS_ACTIVE.filter(status => variables.filter.status.includes(status))
      : []
    if (activeProfile && typeof userId !== 'string') throw createError({ statusCode: 400 })
    let activeProfileOwner: string | undefined
    if (operationName === 'profileCompletedItems' || statuses.some(status => status !== 'APPROVED')) {
      if (!sessionToken(event)) throw createError({ statusCode: 401 })
      const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
      if (!viewer) throw createError({ statusCode: 401 })
      if (viewer.id !== userId) throw createError({ statusCode: 403 })
      if (activeProfile) activeProfileOwner = viewer.id
    }
    const perform = () => gql(operationName, activeProfile ? {
      pagination: variables.pagination,
      filter: { userId, status: statuses.length ? statuses : ['APPROVED'] },
    } : variables, event)
    const data = ['publishItem', 'increaseItemPriorityStatus'].includes(operationName) && typeof variables.input?.itemId === 'string'
      ? await manualListingChange(event, variables.input.itemId, perform, result => {
        const updated = result?.[operationName]
        return updated?.id ? { id: updated.id, priority: updated.priority, optionId: variables.input.priorityStatuses?.[0] } : undefined
      }, operationName === 'publishItem') : await perform()
    return { data: activeProfileOwner && data ? await fillProfileItemPositions(event, activeProfileOwner, data) : data }
  } catch (e: any) {
    if (e instanceof UpstreamGqlError) {
      setResponseStatus(event, 200)
      return { errors: e.errors }
    }
    if (e instanceof Error && e.name === 'TimeoutError') {
      throw createError({ statusCode: 504, message: 'Playerok не ответил вовремя' })
    }
    throw e
  }
})
