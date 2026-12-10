<template>
  <article class="card" :class="{ reveal: animate, 'event-rating': winter?.itemCard.rating }">
    <NuxtLink v-if="showGame && item.game" :to="`/${item.game.slug}/${item.category?.slug || ''}`" class="card-game" v-bind="gameLinkHandlers" @click="rememberGame">
      <img v-if="item.game.logo?.url" :src="imgSize(item.game.logo.url, 96)" :alt="item.game.name" width="32" height="32" class="card-game-logo" loading="lazy" decoding="async" />
      <span class="card-game-meta">
        <span class="t-sm fw-600 truncate">{{ item.game.name }}</span>
        <span v-if="position !== null" class="t-xxs c-secondary card-position">
          <span class="truncate">Позиция в каталоге</span> <span>· {{ formatNumber(position) }}</span>
        </span>
        <span v-else class="t-xxs c-secondary truncate">{{ item.category?.name }}</span>
      </span>
    </NuxtLink>
    <NuxtLink :to="link" class="card-img-link" v-bind="itemLink">
      <span class="card-img">
        <PImg v-if="item.attachment?.url && !item.isAttachmentsForbidden" :src="imgSize(item.attachment.url, 400)" :alt="item.name" width="400" height="300" />
        <PImg v-else-if="!item.attachment && !item.isAttachmentsForbidden" :src="imgSize(PHOTO_DELETED, 400)" :alt="item.name" width="400" height="300" />
        <span v-else class="card-noimg"><Icon name="eye-off-filled" :size="28" /></span>
        <SpecialEventFrame v-if="winter?.itemCard.mask" kind="item-card" />
        <span v-if="item.isAutomated" class="badge badge-auto card-auto"><Icon name="boost-filled" />Автовыдача</span>
      </span>
    </NuxtLink>
    <div class="card-body">
      <div class="card-price-row">
        <span class="card-price" :class="{ sale: discount > 0 }">{{ formatPrice(item.price) }}</span>
        <template v-if="discount > 0">
          <span class="pill-discount">-{{ discount }}%</span>
          <span class="price-old">{{ formatPrice(item.rawPrice) }}</span>
        </template>
      </div>
      <NuxtLink :to="link" class="card-title" v-bind="itemLink"><span class="clamp-2">{{ item.name }}</span></NuxtLink>
      <div v-if="showStatus && status" class="card-status">
        <div class="card-status-row">
          <span class="item-status-label" :data-item-status="item.status">{{ status.label }}</span>
          <span v-if="item.priority === 'PREMIUM'" class="item-premium-badge" title="Премиум"><img src="/images/icons/rocket-new.png" width="18" height="18" alt="Премиум" /></span>
        </div>
        <p v-if="remaining" class="card-status-detail">Осталось {{ remaining }}</p>
      </div>
      <div v-else class="card-seller">
        <template v-if="item.isOfficial || item.seller?.role === 'OFFICIAL_SELLER'">
          <Icon name="verified-rounded" :size="18" class="c-brand" /><span class="t-sm c-secondary">Playerok</span>
        </template>
        <template v-else-if="item.seller">
          <Rating :value="item.seller.rating || 0" :size="16" /><span class="t-sm c-secondary">{{ formatNumber(item.seller.testimonialCounter || 0) }}</span>
        </template>
      </div>
    </div>
  </article>
</template>
<script setup lang="ts">
import type { CatalogItem } from '~/composables/useApi'
import { catalogPosition } from '#shared/utils/catalogPosition'
import { itemStatus } from '~/utils/itemStatus'
const props = withDefaults(defineProps<{ item: CatalogItem; showGame?: boolean; showStatus?: boolean }>(), { showGame: true, showStatus: false })
const status = computed(() => itemStatus(props.item.status))
const inSale = computed(() => props.showStatus && props.item.status === 'APPROVED')
const position = computed(() => inSale.value ? catalogPosition(props.item.sequence) : null)
const remaining = useItemTimeRemaining(computed(() => inSale.value ? props.item.statusExpirationDate : null))
const { winter } = useSpecialEvent()
/** The original shows this picture for items whose attachment was removed. */
const PHOTO_DELETED = 'https://playerok.fra1.digitaloceanspaces.com/photo_deleted.png'
/** Cards created after hydration fade in; server-rendered ones must not re-animate. */
const animate = import.meta.client && !useNuxtApp().isHydrating
const nav = useGameNav()
function rememberGame() { const g = props.item.game; if (g && props.item.category) nav.remember({ ...g, categories: [props.item.category] }, false) }
const gameLinkHandlers = nav.hoverHandlers(() => props.item.game?.slug ?? '', () => props.item.category?.slug, rememberGame)
const itemLink = useItemNav().linkHandlers(() => props.item)
const link = computed(() => `/products/${props.item.slug}`)
const discount = computed(() => discountPercent(props.item.price, props.item.rawPrice))
</script>
<style scoped>
.card { display: flex; flex-direction: column; align-items: stretch; gap: 8px; isolation: isolate; min-width: 0; }
.card-game { display: flex; align-items: center; gap: 8px; min-width: 0; height: 32px; }
.card-game-logo { width: 32px; height: 32px; border-radius: 8px; object-fit: cover; flex-shrink: 0; }
.card-game-meta { display: flex; flex-direction: column; min-width: 0; }
.card-game-meta > span { display: block; line-height: 16px; }
.card-game-meta > .card-position { display: flex; gap: 3px; white-space: nowrap; }
.card-position > span:first-child { min-width: 0; }
.card-position > span:last-child { flex-shrink: 0; }
.card-img-link { display: block; }
.card-img { position: relative; display: block; width: 100%; aspect-ratio: 4 / 3; border-radius: 12px; overflow: hidden; background: var(--bg-tertiary); }
.card-img :deep(img) { transition: opacity .3s ease; }
.card-noimg { display: grid; place-items: center; width: 100%; height: 100%; color: var(--text-tertiary); }
.card-auto { position: absolute; top: 8px; right: 8px; }
/* the original keeps an (empty) 4px badge row under the rating */
.card-body { display: flex; flex-direction: column; min-width: 0; padding-bottom: 4px; }
.card-price-row { display: flex; align-items: center; gap: 8px; height: 26px; overflow: hidden; }
.card-price { font-size: 16px; line-height: 24px; font-weight: 700; white-space: nowrap; }
.card-price.sale { color: var(--red); }
.card-title { display: block; padding: 3px 0; font-size: 14px; line-height: 20px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.card-seller { display: flex; align-items: center; gap: 4px; height: 20px; }
.card-status { color: var(--text-secondary); font-size: 14px; }
.card-status-row { display: flex; align-items: center; gap: 8px; min-height: 24px; }
.card-status-detail { font-size: 12px; line-height: 18px; }
@media (min-width: 720px) {
  .card-img { border-radius: 16px; }
  .card-price-row { height: 28px; }
  .card-price { font-size: 18px; line-height: 28px; }
  .card-title { padding: 2px 0; font-size: 16px; line-height: 24px; }
  .card-seller { height: 24px; }
}
</style>
