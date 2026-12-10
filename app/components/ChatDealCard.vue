<template>
  <div class="chat-deal-event">
    <ChatEventNote :created-at="message.createdAt" :time="time" :title="event.title"
      :detail="payout && event.confirmed && !buyer ? `Оплата будет зачислена на ваш баланс и доступна к выплате: через ${payout}` : event.caption" />
    <NuxtLink v-if="event.paid && deal.item" :to="`/deal/${deal.id}`" class="deal-card-link">
      <span class="deal-card-image">
        <PImg v-if="deal.item.imageURL" :src="imgSize(deal.item.imageURL, 270)" :fallback-src="deal.item.imageURL" alt="" width="180" height="135" />
      </span>
      <span class="deal-card-copy">
        <strong v-if="deal.item.price != null" class="deal-card-price">
          {{ deal.item.price ? formatPrice(deal.item.price) : 'Бесплатно' }}
          <del v-if="deal.item.rawPrice && deal.item.rawPrice > deal.item.price">{{ formatPrice(deal.item.rawPrice) }}</del>
        </strong>
        <span class="truncate">{{ deal.item.name }}</span>
        <span v-if="counterpart" class="deal-card-person"><UserAvatar :name="counterpart.username" :src="imgSize(counterpart.avatarURL, 48, 48)" :size="20" />{{ counterpart.username }}</span>
        <span v-if="status" :class="`deal-card-${status.tone}`">{{ status.text }}</span>
      </span>
    </NuxtLink>
    <DealReviewCard v-if="event.confirmed && deal.testimonial" :review="deal.testimonial" :buyer="reviewBuyer" in-chat class="deal-card-review" />
    <NuxtLink v-else-if="event.confirmed && buyer" :to="`/deal/${deal.id}#review`" class="btn deal-event-action">Оставить отзыв</NuxtLink>
    <NuxtLink v-if="event.refund && buyer" to="/wallet" class="btn deal-event-action">Перейти к балансу</NuxtLink>
  </div>
</template>

<script setup lang="ts">
import { chatDealEvent, type ChatMessage, type ChatParticipant } from '#shared/utils/chat'
import { chatDealStatus, type ChatDeal } from '#shared/utils/deal'

const props = defineProps<{ message: ChatMessage; deal: ChatDeal; counterpart?: ChatParticipant; time: string }>()
const { viewer } = useViewer()
const buyer = computed(() => props.deal.direction === 'IN')
const reviewBuyer = computed(() => buyer.value ? viewer.value ?? undefined : props.counterpart)
const status = computed(() => chatDealStatus(props.deal))
const event = computed(() => chatDealEvent(props.message, props.deal, props.counterpart?.username, viewer.value?.id))
const payout = useItemTimeRemaining(computed(() => props.deal.status === 'CONFIRMED' ? props.deal.confirmation?.payoutAvailableAt : null))
</script>

<style scoped>
.chat-deal-event { display: grid; width: 100%; gap: 12px; }
.deal-card-link, .deal-card-review, .deal-event-action { width: min(100%, 425px); margin-inline: auto; }
.deal-card-link { display: flex; gap: 12px; }
.deal-card-image { position: relative; flex: none; width: 140px; height: 105px; overflow: hidden; border-radius: 8px; background: var(--bg-secondary); }
.deal-card-image :deep(img) { object-fit: contain; }
.deal-card-copy { display: flex; flex-direction: column; min-width: 0; gap: 2px; font-size: 14px; }
.deal-card-price { color: var(--green); font-size: 16px; }
.deal-card-price del, .deal-card-gray { color: var(--text-secondary); font-size: 12px; font-weight: 400; }
.deal-card-price del { margin-left: 4px; }
.deal-card-blue { color: var(--brand); font-size: 12px; }
.deal-card-red { color: var(--red); font-size: 12px; }
.deal-card-person { display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; }
.deal-card-review { background: var(--gray-5); }
@media (min-width: 768px) {
  .chat-deal-event { gap: 16px; }
  .deal-card-image { width: 180px; height: 135px; }
  .deal-card-copy { font-size: 16px; }
}
</style>
