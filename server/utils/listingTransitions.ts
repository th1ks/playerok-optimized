import { catalogPosition } from '../../shared/utils/catalogPosition'

export interface ListingSnapshot {
  id: string
  slug: string
  status: string
  user?: { id: string }
  updatedAt?: string | null
  deletedAt?: string | null
  attachments?: { id: string; url: string }[] | null
  statusPayment?: unknown
  priority?: string | null
  sequence?: number | null
  statusExpirationDate?: string | null
  approvalDate?: string | null
  pauseAvailable?: boolean
  republishAvailable?: boolean
  mayBePublished?: boolean
  isAttachmentsForbidden?: boolean
  name?: string
  price?: number
  rawPrice?: number
  isAutomated?: boolean
  sellerType?: string
  game?: unknown
  category?: unknown
}

interface Transition {
  scope: string
  item: ListingSnapshot
  previousStatus?: string
  indexed: boolean
  expires: number
}

interface ProfileItems {
  edges: { node: (Omit<ListingSnapshot, 'attachments'> & { attachment?: NonNullable<ListingSnapshot['attachments']>[number] | null }) | null; cursor?: string }[]
  pageInfo: { endCursor: string | null; hasNextPage: boolean }
}

const transitions = new Map<string, Transition>()
const ttl = 120_000
const progress: Record<string, number> = {
  PENDING_STATUS_PAYMENT: 0, PENDING_MODERATION: 1, PENDING_APPROVAL: 1, APPROVED: 2,
}

export function trackListingTransition(scope: string, item: ListingSnapshot, previousStatus?: string) {
  if (!item.id || !item.slug || !item.status || !item.user?.id) return
  const key = `${scope}:${item.id}`
  const earlier = transitions.get(key)
  const previous = earlier && earlier.expires > Date.now() ? earlier.item : undefined
  if (previous?.updatedAt && item.updatedAt && Date.parse(previous.updatedAt) > Date.parse(item.updatedAt)) return

  const now = Date.now()
  for (const [entryKey, entry] of transitions) if (entry.expires <= now) transitions.delete(entryKey)
  transitions.delete(key)
  transitions.set(key, {
    scope, item: { ...previous, ...item }, previousStatus: previousStatus ?? previous?.status, indexed: false, expires: now + ttl,
  })
  if (transitions.size > 256) transitions.delete(transitions.keys().next().value!)
}

function liveTransitions(scope: string) {
  return [...transitions.values()].filter(entry => entry.scope === scope && entry.expires > Date.now())
}

function observe(entry: Transition, read: ListingSnapshot) {
  const expected = entry.item
  if (read.status === expected.status) return true

  const difference = Date.parse(read.updatedAt ?? '') - Date.parse(expected.updatedAt ?? '')
  if (difference < 0 && !read.deletedAt && read.status !== 'REMOVED') return false
  const newer = difference > 0
  const advances = progress[read.status] > progress[expected.status]
  const finished = progress[expected.status] !== undefined && ['SOLD', 'BLOCKED', 'DECLINED', 'EXPIRED'].includes(read.status)
  if (!read.deletedAt && read.status !== 'REMOVED' && !newer && (read.status === entry.previousStatus || !(advances || finished))) return false

  entry.previousStatus = expected.status
  entry.item = { ...expected, ...read }
  entry.indexed = false
  return true
}

function statusFields(item: ListingSnapshot) {
  return {
    status: item.status,
    priority: item.priority,
    statusExpirationDate: item.statusExpirationDate,
    sequence: item.sequence,
    statusPayment: item.statusPayment,
    approvalDate: item.approvalDate,
    pauseAvailable: item.pauseAvailable,
    republishAvailable: item.republishAvailable,
    mayBePublished: item.mayBePublished,
    deletedAt: item.deletedAt,
  }
}

function currentSnapshot(entry: Transition, read: ListingSnapshot) {
  const expected = entry.item
  if (!observe(entry, read)) return { ...read, ...statusFields(entry.item) }
  if (read.status !== 'APPROVED' || expected.status !== read.status) return read
  const olderPlacement = !read.updatedAt && entry.previousStatus === 'SOLD' &&
    Date.parse(read.statusExpirationDate ?? '') < Date.parse(expected.statusExpirationDate ?? '')
  if (olderPlacement || Date.parse(read.updatedAt ?? '') < Date.parse(expected.updatedAt ?? '')) return { ...read, ...statusFields(expected) }
  const sequence = catalogPosition(read.sequence) ?? catalogPosition(expected.sequence)
  const expiry = Date.parse(read.statusExpirationDate ?? '') > Date.now() ? read.statusExpirationDate : expected.statusExpirationDate
  if ((sequence === null || sequence === read.sequence) && (!expiry || expiry === read.statusExpirationDate)) return read
  return { ...read, sequence: sequence ?? read.sequence, statusExpirationDate: expiry ?? read.statusExpirationDate }
}

export function latestListing(scope: string, id: string) {
  const entry = transitions.get(`${scope}:${id}`)
  return entry && entry.expires > Date.now() ? entry.item : undefined
}

export function reconcileListing(
  scope: string,
  variables: { slug?: string; id?: string },
  fetched?: ListingSnapshot | null,
): ListingSnapshot | null | undefined {
  const entry = liveTransitions(scope).find(({ item }) => fetched ? fetched.id === item.id :
    item.id === variables.id || item.slug === variables.slug)
  if (!entry || (fetched?.user?.id && fetched.user.id !== entry.item.user?.id)) return fetched
  if (!fetched) return entry.item.deletedAt || entry.item.status === 'REMOVED' ? null : entry.item
  return currentSnapshot(entry, fetched)
}

export function reconcileProfileListings(
  scope: string,
  filter: { userId?: string; status?: string[]; priority?: string } | undefined,
  after: string | undefined,
  page: ProfileItems,
): ProfileItems {
  if (!filter?.userId || !Array.isArray(filter.status)) return page
  const recent = liveTransitions(scope).filter(({ item }) => item.user?.id === filter.userId)
  if (!recent.length) return page
  const entries = new Map(recent.map(entry => [entry.item.id, entry]))
  const seen = new Set<string>()
  const edges = page.edges.flatMap(edge => {
    const node = edge.node
    const entry = node && entries.get(node.id)
    if (!node || !entry) return [edge]
    seen.add(node.id)
    const current = currentSnapshot(entry, node)
    if (current.deletedAt || !filter.status!.includes(current.status)) return []
    if (node.status === current.status) entry.indexed = true
    return current === node ? [edge] : [{ ...edge, node: current }]
  })
  const pending = after ? [] : recent.filter(entry => !entry.indexed && !seen.has(entry.item.id) &&
    entry.item.status !== 'REMOVED' && filter.status!.includes(entry.item.status) && !entry.item.deletedAt &&
    (!filter.priority || entry.item.priority === filter.priority))
  const added = pending.reverse().map(({ item }) => ({
    node: {
      id: item.id, slug: item.slug, name: item.name, status: item.status, price: item.price, rawPrice: item.rawPrice,
      priority: item.priority, sequence: item.sequence, statusExpirationDate: item.statusExpirationDate,
      isAutomated: item.isAutomated, sellerType: item.sellerType, game: item.game, category: item.category,
      user: item.user, isAttachmentsForbidden: item.isAttachmentsForbidden,
      attachment: item.isAttachmentsForbidden ? null : item.attachments?.[0] ?? null,
    },
  }))
  if (!added.length && edges.length === page.edges.length && edges.every((edge, index) => edge === page.edges[index])) return page
  return { ...page, edges: [...added, ...edges] }
}
