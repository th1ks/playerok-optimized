<template>
  <section v-if="items.length" aria-label="Товары события" class="container event-items">
    <Carousel :gap="16" size="sm" :step="540">
      <NuxtLink v-for="item in items" :key="item.slug" :to="`/products/${item.slug}`" class="event-item">
        <div class="event-item-image">
          <PImg v-if="item.attachments?.[0]?.url" :src="imgSize(item.attachments[0].url, 360)" width="224" height="168" />
          <SpecialEventFrame v-if="winter?.itemCard.mask" kind="item-card" />
        </div>
        <strong>{{ formatPrice(item.price) }}</strong>
        <span class="truncate">{{ item.name }}</span>
      </NuxtLink>
    </Carousel>
  </section>
</template>

<script setup lang="ts">
interface EventItem {
  slug: string
  name: string
  price: number
  attachments?: { url: string }[]
}

const { event, winter } = useSpecialEvent()
const { gql } = useApi()
const slugs = computed(() => [...new Set(event.value?.items ?? [])])
const { data: items } = await useAsyncData(() => `special-event-items:${slugs.value.join(',')}`, async () => {
  const keys = slugs.value
  if (!keys.length) return []
  const result = await gql<{ specialEventItems: { item: EventItem | null }[] }>('specialEventItems', { slugs: keys }).catch(() => null)
  const available = new Map((result?.specialEventItems ?? []).flatMap(({ item }) => item ? [[item.slug, item] as const] : []))
  return keys.map(slug => available.get(slug)).filter((item): item is EventItem => !!item)
}, { default: () => [] as EventItem[] })
</script>

<style scoped>
.event-items { margin-block: 16px; }
.event-item { display: grid; gap: 4px; flex: 0 0 clamp(146px, 30vw, 224px); min-width: 0; }
.event-item-image { position: relative; aspect-ratio: 4 / 3; overflow: hidden; border-radius: 12px; background: var(--bg-tertiary); }
</style>
