import type { ListingSnapshot } from './listingTransitions'

type Listener = (item: ListingSnapshot, previousId: string) => void
const listeners = new Map<string, Set<Listener>>()

export function listenToPublications(owner: string, listener: Listener) {
  const group = listeners.get(owner) ?? new Set<Listener>()
  listeners.set(owner, group)
  group.add(listener)
  return () => {
    group.delete(listener)
    if (!group.size) listeners.delete(owner)
  }
}

export function notifyPublication(item: ListingSnapshot, previousId: string) {
  if (!item.user?.id || !item.slug) return
  for (const listener of listeners.get(item.user.id) ?? []) listener(item, previousId)
}
