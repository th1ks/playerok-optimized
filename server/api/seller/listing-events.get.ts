import { listenToPublications } from '../../utils/listingPublications'
import { expireAccountReads, gql, rememberListingTransition, sessionToken } from '../../utils/upstream'
import type { ListingPublication } from '../../../shared/utils/listingPublication'

export default defineEventHandler(async event => {
  if (!sessionToken(event)) throw createError({ statusCode: 401 })
  const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
  if (!viewer) throw createError({ statusCode: 401 })
  setHeader(event, 'X-Accel-Buffering', 'no')
  const stream = createEventStream(event, { autoclose: false })
  const stop = listenToPublications(viewer.id, (item, previousId) => {
    expireAccountReads(event)
    rememberListingTransition(event, item, previousId === item.id ? 'SOLD' : undefined)
    const data: ListingPublication = { previousId, id: item.id, slug: item.slug, status: item.status,
      sequence: item.sequence, statusExpirationDate: item.statusExpirationDate }
    void stream.push({ event: 'published', data: JSON.stringify(data) }).catch(() => stream.close())
  })
  const heartbeat = setInterval(() => { void stream.push({ event: 'heartbeat', data: '{}' }).catch(() => stream.close()) }, 20_000)
  event.node.res.once('close', () => { void stream.close() })
  stream.onClosed(() => { stop(); clearInterval(heartbeat) })
  void stream.push({ event: 'ready', data: '{}' }).catch(() => stream.close())
  return stream.send()
})
