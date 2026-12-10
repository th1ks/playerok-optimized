import type { ListingPublication } from '#shared/utils/listingPublication'

export function useListingPublications(ownerId: Ref<string>, update: (publication?: ListingPublication) => void) {
  onMounted(() => watch(ownerId, (id, _, onCleanup) => {
    if (!id) return
    const stream = new EventSource('/api/seller/listing-events')
    let connected = false
    stream.addEventListener('ready', () => {
      if (connected) update()
      connected = true
    })
    stream.addEventListener('published', event => update(JSON.parse(event.data)))
    onCleanup(() => stream.close())
  }, { immediate: true }))
}
