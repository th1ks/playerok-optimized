import { listenToChats } from '../../utils/chatRealtime'
import { requireChatSession } from '../../utils/chatService'
import { gql } from '../../utils/upstream'

export default defineEventHandler(async event => {
  const token = requireChatSession(event)
  const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
  if (!viewer?.id) throw createError({ statusCode: 401 })

  const stream = createEventStream(event, { autoclose: false })
  setHeader(event, 'x-accel-buffering', 'no')
  let closed = false
  const push: Parameters<typeof listenToChats>[3] = (name, data) => {
    if (!closed) void stream.push({ event: name, data: JSON.stringify(data ?? {}) }).catch(() => close())
  }
  const unsubscribe = listenToChats(event, token, viewer.id, push)
  const heartbeat = setInterval(() => {
    if (!closed) void stream.push({ event: 'heartbeat', data: '{}' }).catch(() => close())
  }, 15_000)
  function close() {
    if (closed) return
    closed = true
    clearInterval(heartbeat)
    unsubscribe()
    void stream.close()
  }
  event.node.res.once('close', close)
  stream.onClosed(close)
  return stream.send()
})
