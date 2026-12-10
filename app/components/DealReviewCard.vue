<template>
  <article class="testimonial-card">
    <header class="testimonial-head">
      <NuxtLink v-if="name" :to="link(name)" class="testimonial-user">
        <UserAvatar :key="identity" :name="name" :src="avatars[0]" :fallback-src="avatars.slice(1)" :size="32" @unavailable="loadAvatar" />
        <span><strong>{{ name }}</strong><Rating v-if="!centeredRating" :value="review.rating" :size="13" /></span>
      </NuxtLink>
      <Rating v-else-if="!centeredRating" :value="review.rating" :size="16" />
      <span v-if="review.status?.replace('_', '').toLowerCase() === 'pendingapproval'" class="testimonial-moderation">На модерации</span>
      <time v-else-if="review.createdAt" :datetime="review.createdAt">{{ humanDate(review.createdAt) }}</time>
    </header>
    <Rating v-if="centeredRating" class="testimonial-centered-rating" :value="review.rating" :size="40" />
    <p v-else-if="review.text">{{ review.text }}</p>
  </article>
</template>

<script setup lang="ts">
import { viewerAvatarURLs } from '~/composables/useViewer'
import type { ChatParticipant } from '#shared/utils/chat'
import type { DealReview } from '#shared/utils/deal'

const props = defineProps<{ review: DealReview; buyer?: ChatParticipant; inChat?: boolean }>()
const centeredRating = computed(() => props.inChat && !props.review.text?.trim())
const { viewer } = useViewer()
const { loadUser, peekUser, link } = useProfile()
const name = computed(() => props.review.creator?.username || props.buyer?.username || '')
const identity = computed(() => props.review.creator?.id || props.review.creatorId || props.buyer?.id || name.value)
const same = (left?: string, right?: string) => !!left && !!right && left.toLowerCase() === right.toLowerCase()
const own = computed(() => same(viewer.value?.id, identity.value) || same(viewer.value?.username, name.value))
const avatars = computed(() => {
  const cached = name.value ? peekUser(name.value) : undefined
  const profile = cached && (same(cached.id, identity.value) || same(cached.username, name.value)) ? cached : undefined
  const buyerAvatar = same(props.buyer?.id, identity.value) ? props.buyer?.avatarURL : undefined
  const urls = [...(own.value ? viewerAvatarURLs(viewer.value?.profile ?? undefined) : []),
    props.review.creator?.avatarURL, buyerAvatar, profile?.avatarURL, profile?.fallbackAvatarURL]
  return [...new Set(urls.filter((url): url is string => !!url).map(url => imgSize(url, 64, 64)))]
})
let requested = ''
function loadAvatar() {
  const username = name.value
  if (!username || requested === username) return
  requested = username
  void loadUser(username).catch(() => undefined)
}
</script>

<style scoped>
.testimonial-card { display: grid; gap: 12px; padding: 16px; border-radius: 8px; background: var(--bg-primary); text-align: left; }
.testimonial-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.testimonial-user { display: flex; align-items: center; gap: 10px; min-width: 0; }
.testimonial-user > span:last-child { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; gap: 2px; }
.testimonial-user strong { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.testimonial-head time, .testimonial-moderation { flex: none; margin-inline-start: auto; font-size: 12px; color: var(--text-secondary); }
.testimonial-centered-rating { justify-self: center; min-height: 50px; }
.testimonial-moderation { color: var(--brand); }
.testimonial-card p { margin: 0; min-height: 50px; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 14px; line-height: 1.5; }
@media (min-width: 768px) { .testimonial-card { padding: 20px; gap: 16px; } .testimonial-user { gap: 14px; } }
</style>
