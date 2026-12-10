<template>
  <div class="pl">
    <template v-if="list.length || loading">
      <TransitionGroup tag="div" class="pl-grid" name="pl-in" appear :aria-busy="loading">
        <template v-for="(p, i) in list" :key="p.id">
          <DealCard v-if="p.kind === 'deal' && p.deal" :deal="p.deal" :variant="variant" :style="{ '--i': i % 6 }" />
          <div v-else class="pl-dep" :style="{ '--i': i % 6 }">
            <span class="pl-dep-img"><img :src="p.kind === 'steam' ? '/images/top-up-services/purchase/steam.png' : p.raw?.premiumMonths ? '/images/top-up-services/purchase/telegram-premium.png' : '/images/top-up-services/purchase/tg-stars.png'" alt="" /></span>
            <span class="pl-dep-col">
              <b class="pl-dep-price">{{ depPrice(p) }}</b>
              <span class="pl-dep-title">{{ depTitle(p) }}</span>
              <span class="pl-dep-seller"><img src="/images/avatars/official.png" alt="" class="pl-dep-ava" onerror="this.style.display='none'" /><span>Playerok</span><Icon name="verified-rounded" :size="14" class="c-brand" /></span>
              <span class="pl-dep-status" :class="{ err: depStatus(p).err }">{{ depStatus(p).text }}</span>
            </span>
          </div>
        </template>
        <div v-for="i in loading && (hasMore || !list.length) ? (list.length ? 2 : 4) : 0" :key="'sk' + i" class="pl-dep" aria-hidden="true">
          <span class="skeleton pl-dep-img" />
          <span class="pl-dep-col pl-dep-sk">
            <span class="skeleton" style="width: 64px; height: 20px" />
            <span class="skeleton" style="width: 80%; height: 16px" />
            <span class="skeleton" style="width: 55%; height: 14px" />
          </span>
        </div>
      </TransitionGroup>
    </template>
    <div v-if="error && !loading" class="pl-empty" role="status">
      <h3 class="pl-empty-title">Что-то пошло не так</h3>
      <button type="button" class="btn btn-primary pl-empty-btn" @click="emit('retry')">Повторить</button>
    </div>
    <div v-else-if="!list.length && !loading" class="pl-empty">
      <img src="/images/icons/Sad.png" alt="" width="56" height="56" />
      <h3 class="pl-empty-title">{{ emptyTitle }}</h3>
      <p v-if="emptyCaption" class="pl-empty-caption">{{ emptyCaption }}</p>
      <NuxtLink v-if="emptyTo" :to="emptyTo" class="btn btn-primary pl-empty-btn">{{ emptyButton }}</NuxtLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Purchase } from '~/composables/useDeals'
/** Deals grid (1 column, 2 from 1024px) with the original's deposit cards and empty states. */
defineProps<{ list: Purchase[]; loading: boolean; hasMore: boolean; error: string | null; variant: 'IN' | 'OUT'; emptyTitle: string; emptyCaption?: string; emptyButton?: string; emptyTo?: string }>()
const emit = defineEmits<{ retry: [] }>()
const { money } = useProfile()
const STEAM: Record<string, string> = { PROCESSING: 'В процессе', CONFIRMED: 'Завершено', FAILED: 'Ошибка' }
const STARS: Record<string, string> = { SENT: 'В процессе', PENDING: 'В процессе', PROCESSING: 'В процессе', COMPLETED: 'Завершено', FAILED: 'Ошибка' }
function depPrice(p: Purchase) {
  const r = p.raw ?? {}
  if (p.kind === 'steam') return ['RUB', 'USD', 'KZT', 'BYN'].includes(r.currency) ? new Intl.NumberFormat('ru-RU', { style: 'currency', currency: r.currency }).format(r.amountInCurrency ?? 0).replace(',00', '') : money(r.amount ?? 0)
  return money(r.rubAmount ?? 0)
}
function depTitle(p: Purchase) {
  const r = p.raw ?? {}
  if (p.kind === 'steam') return `Пополнение на ${money(r.amountAfterFee ?? 0)}`
  if (r.premiumMonths) return `Премиум на ${r.premiumMonths} мес.`
  return `Пополнение на ${new Intl.NumberFormat('ru-RU').format(r.starsAmount ?? 0)} ⭐`
}
function depStatus(p: Purchase) {
  const r = p.raw ?? {}
  const st = p.kind === 'steam' ? r.steamDepositStatus : r.fragmentDepositStatus
  const text = (p.kind === 'steam' ? STEAM : STARS)[st] || String(st ?? '')
  return { text, err: st === 'FAILED' }
}
</script>

<style scoped>
.pl-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
.pl-in-enter-active { transition: opacity .3s var(--ease-out), transform .3s var(--ease-out); transition-delay: calc(var(--i, 0) * 40ms); }
.pl-in-enter-from { opacity: 0; transform: translateY(12px); }
.pl-dep-sk { flex: 1; gap: 8px; }
.pl-dep { display: flex; gap: 12px; min-width: 0; }
.pl-dep-img { flex-shrink: 0; width: 140px; height: 105px; border-radius: 8px; overflow: hidden; background: var(--bg-tertiary); }
.pl-dep-img img { width: 100%; height: 100%; object-fit: cover; }
.pl-dep-col { display: flex; flex-direction: column; min-width: 0; }
.pl-dep-price { font-size: 16px; font-weight: 700; }
.pl-dep-title { font-size: 14px; line-height: 170%; }
.pl-dep-seller { display: flex; align-items: center; gap: 4px; font-size: 12px; line-height: 170%; font-weight: 700; }
.pl-dep-ava { width: 16px; height: 16px; border-radius: 50%; }
.pl-dep-status { color: var(--text-secondary); font-size: 12px; line-height: 170%; }
.pl-dep-status.err { color: var(--red); }
.pl-empty { display: flex; flex-direction: column; align-items: center; padding: 4px 0 24px; text-align: center; }
.pl-empty-title { margin: 12px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.pl-empty-caption { margin: 6px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }
.pl-empty-btn { width: 100%; margin-top: 24px; }
@media (min-width: 720px) {
  .pl-dep-img { width: 180px; height: 135px; }
  .pl-dep-price { font-size: 18px; }
  .pl-dep-title { font-size: 16px; line-height: 160%; }
  .pl-dep-seller, .pl-dep-status { font-size: 14px; }
  .pl-dep-ava { width: 20px; height: 20px; }
  .pl-empty-title { margin-top: 16px; font-size: 24px; line-height: 135%; }
  .pl-empty-caption { margin-top: 12px; font-size: 16px; }
}
@media (min-width: 1024px) {
  .pl-grid { grid-template-columns: repeat(2, 1fr); gap: 20px; }
  .pl-empty-btn { width: 449px; }
}
</style>
