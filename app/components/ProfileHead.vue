<template>
  <div class="ph" :class="{ own: isOwn }">
    <!-- l6: back (strangers) or menu (own) + "Профиль X" -->
    <div class="ph-top container">
      <div class="ph-top-l">
        <NuxtLink v-if="!isOwn" to="/" class="ph-ibtn" aria-label="На главную"><Icon name="arrow-left" size="100%" /></NuxtLink>
        <button v-else type="button" class="ph-ibtn" aria-label="Меню" @click="menuOpen = true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M20 13H2V11H20V13Z" fill="currentColor" /><path fill-rule="evenodd" clip-rule="evenodd" d="M18 19H2V17H18V19Z" fill="currentColor" /><path fill-rule="evenodd" clip-rule="evenodd" d="M22 7H2V5H22V7Z" fill="currentColor" /></svg>
        </button>
      </div>
      <h1 class="ph-title">{{ title }}</h1>
    </div>

    <!-- skeleton while the user loads (client navigation) -->
    <div v-if="loadError && !user" class="container ph-load-error" role="status">
      <p>{{ loadError }}</p>
      <button type="button" class="btn btn-primary" @click="emit('retry')">Повторить</button>
    </div>
    <div v-else-if="!headless && !user" class="ph-body" aria-busy="true">
      <div class="container">
        <div class="ph-col ph-card">
          <div class="ph-user">
            <span class="skeleton ph-sk-ava" />
            <div class="ph-meta">
              <span class="skeleton ph-sk-line" style="width: 160px; height: 24px" />
              <span class="skeleton ph-sk-line" style="width: 200px; height: 20px; margin-top: 6px" />
              <span class="skeleton ph-sk-line" style="width: 130px; height: 14px; margin-top: 8px" />
            </div>
          </div>
        </div>
      </div>
      <div v-if="tabs?.length" class="ph-tabs"><div class="ph-tabs-row"><span v-for="t in tabs" :key="t.to" class="skeleton ph-sk-tab" /></div></div>
    </div>
    <template v-if="!headless && user">
      <div class="ph-body">
        <!-- own profile: balance card -->
        <div v-if="isOwn" class="container">
          <div class="ph-col ph-balance-wrap">
            <NuxtLink to="/wallet" class="ph-balance">
              <span class="ph-balance-l">
                <img src="/images/icons/Wallet.png" width="32" height="32" alt="" />
                <span v-if="user.balance || wallet" class="ph-balance-sum" :class="{ frozen: user.hasFrozenBalance || wallet?.frozen }">{{ money(wallet?.available ?? user.balance?.available ?? 0) }}</span>
                <span v-else class="ph-balance-sum">Баланс</span>
                <span v-if="pendingIncome" class="ph-balance-pending">🔒 {{ money(pendingIncome) }}</span>
              </span>
              <Icon name="chevron-right" :size="24" class="ph-balance-chev" />
            </NuxtLink>
          </div>
        </div>

        <!-- W: avatar, name, rating, since -->
        <div class="container">
          <div class="ph-col ph-card">
            <div class="ph-user">
              <UserAvatar :name="user.username" :src="avatars[0]" :fallback-src="avatars.slice(1)" :size="80" eager class="ph-ava" @resolved="isOwn && rememberAvatar(user.id, $event)" />
              <div class="ph-meta">
                <span class="ph-name" :class="{ blocked: user.isBlocked }">{{ user.username }}<Icon v-if="user.role === 'OFFICIAL_SELLER'" name="verified-rounded" :size="22" class="ph-verified c-brand" /></span>
                <span v-if="user.testimonialCounter || isOwn" class="ph-rating">
                  <Rating :value="user.rating ?? 0" :size="16" />
                  <b v-if="user.rating" class="ph-rating-num">{{ Number(user.rating).toFixed(1) }}</b>
                  <NuxtLink v-if="user.testimonialCounter" :to="link(user.username, '/reviews')" class="ph-count">{{ user.testimonialCounter }} {{ plural(user.testimonialCounter, 'отзыв', 'отзыва', 'отзывов') }}</NuxtLink>
                  <span v-else class="ph-count ph-none">нет отзывов</span>
                </span>
                <span class="ph-since">на Playerok с {{ monthYear(user.createdAt) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- oO: section tabs, own profile only -->
        <nav v-if="isOwn" class="ph-tabs ph-tabs-lg" aria-label="Разделы профиля">
          <div class="ph-tabs-row">
            <NuxtLink :to="link(user.username)" class="ph-tab lg" :class="{ on: section === 'products' }" replace>Мои товары</NuxtLink>
            <NuxtLink :to="link(user.username, '/purchases')" class="ph-tab lg" :class="{ on: section === 'purchases' }" replace>Покупки</NuxtLink>
            <NuxtLink :to="link(user.username, '/sales')" class="ph-tab lg" :class="{ on: section === 'sales' }" replace>Продажи</NuxtLink>
          </div>
        </nav>
        <!-- page's own sub tabs (Активные / Завершённые, sale statuses) -->
        <nav v-if="tabs?.length" class="ph-tabs" aria-label="Фильтр">
          <div class="ph-tabs-row">
            <NuxtLink v-for="t in tabs" :key="t.to" :to="t.to" class="ph-tab" :class="{ on: t.on }" replace>{{ t.text }}</NuxtLink>
          </div>
        </nav>
      </div>
    </template>

    <ProfileMenu :open="menuOpen" @close="menuOpen = false" />
  </div>
</template>

<script setup lang="ts">
import type { PublicUser } from '~/composables/useProfile'
/** Profile pages' header after the original's profile layout: title bar, balance card + section tabs for yourself, user card, status tabs. */
export interface HeadTab { text: string; to: string; on: boolean }
const props = withDefaults(defineProps<{ user: PublicUser | null; title: string; section?: 'products' | 'purchases' | 'sales'; tabs?: HeadTab[]; headless?: boolean; loadError?: string }>(), { section: 'products', tabs: () => [], headless: false })
const emit = defineEmits<{ retry: [] }>()
const { viewer, wallet, rememberAvatar } = useViewer()
const { link, money } = useProfile()
const menuOpen = ref(false)
const isOwn = computed(() => !!viewer.value && !!props.user && viewer.value.id === props.user.id)
const pendingIncome = computed(() => wallet.value?.pendingIncome ?? props.user?.balance?.pendingIncome ?? 0)
const avatars = computed(() => [...new Set([
  ...(isOwn.value ? viewerAvatarURLs(viewer.value?.profile) : []),
  props.user?.avatarURL, props.user?.fallbackAvatarURL,
].filter((url): url is string => !!url))].map(url => imgSize(url, 160, 160)))
</script>

<style scoped>
.ph-top { position: relative; display: flex; align-items: center; justify-content: center; padding-top: 20px; padding-bottom: 20px; }
.ph:not(.own) .ph-top { margin-bottom: 8px; }
.ph-top-l { position: absolute; left: 16px; display: flex; align-items: center; margin-right: 16px; }
.ph-ibtn { display: inline-flex; width: 24px; height: 24px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.ph-ibtn:hover { color: var(--text-secondary); }
.ph-ibtn svg { width: 100%; height: 100%; }
.ph-title { min-width: 0; margin: 0; font-size: 16px; line-height: 24px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ph-col { width: 100%; }
.ph-load-error { display: grid; justify-items: center; gap: 16px; padding-block: 24px; text-align: center; }
.ph-sk-ava { flex-shrink: 0; width: 72px; height: 72px; border-radius: 50%; }
.ph-sk-line { display: block; border-radius: 6px; }
.ph-sk-tab { width: 110px; height: 36px; border-radius: 80px; }
@media (min-width: 720px) { .ph-sk-ava { width: 80px; height: 80px; } .ph-sk-tab { height: 44px; } }
.ph-balance-wrap { margin-bottom: 20px; }
.ph-balance { display: flex; align-items: center; height: 52px; padding: 0 16px; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); user-select: none; transition: background-color .15s var(--ease-default); }
.ph-balance-l { display: flex; flex: 1; align-items: center; min-width: 0; white-space: nowrap; overflow: hidden; }
.ph-balance-l img { flex-shrink: 0; width: 32px; height: 32px; }
.ph-balance-sum { margin-left: 12px; font-size: 16px; line-height: 160%; font-weight: 700; }
.ph-balance-sum.frozen { color: var(--red); }
.ph-balance-pending { margin-left: 6px; color: var(--gray-2); font-size: 16px; font-weight: 700; }
.ph-balance-chev { flex-shrink: 0; }

.ph-card { margin-bottom: 24px; }
.ph-user { display: flex; align-items: center; }
.ph-meta { display: flex; flex: 1 1 auto; flex-direction: column; min-width: 0; margin-left: 16px; }
.ph-name { display: inline-flex; align-items: center; font-size: 20px; line-height: 140%; font-weight: 700; word-break: break-word; }
.ph-name.blocked { color: var(--red); }
.ph-verified { flex-shrink: 0; width: 20px; height: 20px; margin-left: 8px; }
.ph-rating { display: flex; align-items: center; }
.ph-rating-num { margin-left: 6px; font-size: 16px; line-height: 160%; font-weight: 600; }
.ph-count { align-self: flex-end; margin-left: 6px; color: var(--brand); font-size: 14px; line-height: 170%; white-space: nowrap; }
.ph-count:hover { color: var(--brand-hover); }
.ph-none { color: var(--gray-2); }
.ph-since { color: var(--gray-2); font-size: 12px; line-height: 170%; }



/* tabs: the original's Tab pills (radius 80, size 14 = 36/44px, size 16 = 40/52px) */
.ph-tabs { width: 100%; max-width: 1560px; margin: 0 auto 24px; overflow-x: auto; scrollbar-width: none; }
.ph-tabs::-webkit-scrollbar { display: none; }
.ph-tabs-lg { margin-bottom: 16px; }
.ph-tabs-row { display: inline-flex; gap: 8px; padding: 0 16px; }
.ph-tab { display: flex; flex-shrink: 0; align-items: center; justify-content: center; height: 36px; padding: 6px 16px; border-radius: 80px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; line-height: 170%; white-space: nowrap; user-select: none; transition: background-color .15s var(--ease-default), color .15s var(--ease-default); }
.ph-tab.lg { height: 40px; padding: 7px 20px; font-size: 16px; line-height: 160%; }
.ph-tab.on { background: var(--btn); color: #fff; font-weight: 600; }


@media (max-width: 719px) { .ph-ava { width: 72px !important; height: 72px !important; font-size: 30px !important; } }
@media (min-width: 720px) {
  .ph-top { padding-top: 26px; padding-bottom: 26px; }
  .ph-top-l { left: 20px; margin-right: 20px; }
  .ph-ibtn { width: 32px; height: 32px; }
  .ph-balance-wrap { margin-bottom: 28px; }
  .ph-balance { height: 68px; padding: 0 20px; }
  .ph-balance-sum { margin-left: 16px; }
  .ph-balance-pending { margin-left: 8px; }
  .ph-card { margin-bottom: 32px; }
  .ph-meta { margin-left: 20px; }
  .ph-verified { width: 22px; height: 22px; }
  .ph-rating-num, .ph-count { margin-left: 8px; }
  .ph-count { margin-bottom: 1px; }

  .ph-tabs { margin-bottom: 32px; }
  .ph-tabs-lg { margin-bottom: 20px; }
  .ph-tabs-row { gap: 12px; padding: 0 20px; }
  .ph-tab { height: 44px; padding: 10px 20px; }
  .ph-tab.lg { height: 52px; padding: 12px 28px; font-size: 18px; line-height: 155%; }
}
@media (min-width: 1024px) {
  .ph-top { justify-content: flex-start; padding-top: 8px; padding-bottom: 20px; }
  .ph:not(.own) .ph-top { margin-bottom: 0; }
  .ph-top-l { position: static; }
  .ph-body { margin-top: 20px; }
  .ph-col { width: fit-content; min-width: 398px; }
  .ph-balance:hover { background: var(--bg-tertiary-hover); }
  .ph-tab:not(.on):hover { background: var(--bg-tertiary-hover); }
  .ph-tab.on:hover { background: var(--btn-hover); }
}
@media (min-width: 1440px) {
  .ph-col { min-width: 507px; }
}
</style>
