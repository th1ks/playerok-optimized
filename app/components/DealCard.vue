<template>
  <NuxtLink :to="`/deal/${deal.id}`" class="dc">
    <span class="dc-img">
      <PImg v-if="pic" :src="imgSize(pic, 270, 360)" alt="" width="180" height="135" />
      <span class="dc-shade" />
    </span>
    <span class="dc-col">
      <span class="dc-price">
        <b v-if="deal.item.price === 0" class="dc-free">Бесплатно</b>
        <template v-else>
          <b :class="{ sale: deal.item.rawPrice > deal.item.price }">{{ formatPrice(deal.item.price) }}</b>
          <template v-if="deal.item.rawPrice > deal.item.price"><span class="pill-discount dc-pill">-{{ discountPercent(deal.item.price, deal.item.rawPrice) }}%</span><span class="price-old">{{ formatNumber(deal.item.rawPrice) }}</span></template>
        </template>
      </span>
      <span class="dc-name">{{ deal.item.name }}</span>
      <span class="dc-user">
        <UserAvatar :name="other.username" :src="imgSize(other.avatarURL, 40, 40)" :size="20" class="dc-ava" />
        <span class="dc-username">{{ other.username }}</span>
      </span>
      <span v-if="'rating' in line" class="dc-status"><Rating :value="line.rating" :size="16" /></span>
      <span v-else class="dc-status" :class="line.color">{{ line.text }}</span>
    </span>
  </NuxtLink>
</template>

<script setup lang="ts">
import { dealStatusLine, type Deal } from '~/composables/useProfile'
/** Purchases / sales list card after the original's ItemDealCard: picture 140×105 (180×135), price, name, counterpart, status line. */
const props = defineProps<{ deal: Deal; variant: 'IN' | 'OUT' }>()
const asBuyer = computed(() => props.variant === 'IN')
/** You see the seller on a purchase and the buyer on a sale. */
const other = computed(() => (asBuyer.value ? props.deal.item.user : props.deal.user))
const pic = computed(() => (props.deal.item.isAttachmentsForbidden ? null : props.deal.item.attachments?.[0]?.url ?? null))
const line = computed(() => dealStatusLine(props.deal, asBuyer.value))
</script>

<style scoped>
.dc { display: flex; gap: 12px; min-width: 0; overflow: hidden; color: var(--text-primary); }
.dc-img { position: relative; flex-shrink: 0; width: 140px; height: 105px; border-radius: 8px; overflow: hidden; background: var(--bg-tertiary); }
.dc-img :deep(img) { width: 100%; height: 100%; object-fit: cover; }
.dc-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0, 0, 0, 0) 50%, #000 100%); opacity: .5; }
.dc-col { display: flex; flex: 1; flex-direction: column; min-width: 0; white-space: nowrap; overflow: hidden; }
.dc-price { display: flex; align-items: center; gap: 4px; font-size: 16px; line-height: 160%; }
.dc-price b { font-weight: 700; }
.dc-price b.sale { color: var(--red); }
.dc-free { color: var(--green, #22c55e); }
.dc-pill { padding: 0 5px; font-size: 12px; line-height: 18px; }
.dc-name { font-size: 14px; line-height: 170%; overflow: hidden; text-overflow: clip; -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 3em), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 3em), transparent); }
.dc-user { display: flex; align-items: center; gap: 4px; margin-top: 2px; min-width: 0; }
.dc-ava { flex-shrink: 0; width: 16px !important; height: 16px !important; font-size: 8px !important; }
.dc-username { font-size: 12px; line-height: 170%; font-weight: 700; overflow: hidden; text-overflow: ellipsis; }
.dc-status { display: flex; margin-top: 2px; font-size: 12px; line-height: 170%; }
.dc-status.blue { color: var(--brand); }
.dc-status.gray { color: var(--gray-2); }
.dc-status.red { color: var(--red); }
@media (min-width: 720px) {
  .dc-img { width: 180px; height: 135px; }
  .dc-ava { width: 20px !important; height: 20px !important; font-size: 10px !important; }
  .dc-pill { padding: 0 6px; }
}
</style>
