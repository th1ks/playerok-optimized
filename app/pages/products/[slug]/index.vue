<template>
  <div class="pp">
    <!-- back + game -->
    <header class="pp-top container">
      <button type="button" class="pp-back" aria-label="Назад" @click="back"><Icon name="arrow-left" :size="24" /></button>
      <NuxtLink v-if="view?.game" :to="catLink" class="pp-game">
        <span class="pp-game-logo"><img v-if="view.game.logo" :src="imgSize(view.game.logo, 80, 80)" :alt="view.game.name" width="40" height="40" /></span>
        <span class="pp-game-meta">
          <span class="pp-game-name">{{ view.game.name }}</span>
          <span v-if="catalogSequence != null" class="pp-game-cat">Позиция в каталоге · {{ formatNumber(catalogSequence) }}</span>
          <span v-else class="pp-game-cat">{{ view.category?.name }}</span>
        </span>
      </NuxtLink>
      <span v-else class="pp-game"><span class="skeleton pp-game-logo" /><span class="pp-game-meta"><span class="skeleton pp-sk-line" style="width: 90px" /><span class="skeleton pp-sk-line" style="width: 60px" /></span></span>
    </header>

    <div class="container pp-wrap">
      <div v-if="coverStatus" class="pp-cover-status" :class="`tone-${coverStatus.tone}`" role="status">
        <strong>{{ coverStatus.label }}</strong>
        <p v-if="coverStatus.caption">{{ coverStatus.caption }}</p>
      </div>
      <div class="pp-grid">
        <!-- gallery -->
        <section class="pp-slider" aria-label="Изображения товара">
          <div ref="track" class="pp-track scroller" @scroll.passive="onSlide">
            <button v-for="(src, i) in view?.images.length ? view.images : [null]" :key="`${i}:${src ?? ''}`" type="button" class="pp-slide" :aria-label="`Открыть изображение ${i + 1}`" @click="src && (viewer = i)">
              <PImg v-if="src" :src="imgSize(src, 1000)" :fallback-src="src" :alt="view?.name" width="995" height="746" :eager="i === 0" />
              <span v-else-if="view && !view.images.length" class="pp-noimg"><Icon name="eye-off-filled" :size="40" /></span>
              <span v-else class="skeleton pp-slide-sk" />
            </button>
          </div>
          <template v-if="(view?.images.length ?? 0) > 1">
            <button type="button" class="pp-nav pp-nav-prev" :disabled="slide === 0" aria-label="Предыдущее" @click="goSlide(slide - 1)"><Icon name="arrow-left-circle" :size="24" /></button>
            <button type="button" class="pp-nav pp-nav-next" :disabled="slide === view!.images.length - 1" aria-label="Следующее" @click="goSlide(slide + 1)"><Icon name="arrow-right-circle" :size="24" /></button>
            <div class="pp-dots"><span v-for="(_, i) in view!.images" :key="i" class="pp-dot" :class="{ on: i === slide }" /></div>
          </template>
        </section>

        <!-- price, title, obtaining, buy -->
        <aside class="pp-aside">
          <div class="pp-price-row">
            <template v-if="view">
              <span class="pp-price">{{ formatPrice(view.price) }}</span>
              <template v-if="discount > 0">
                <span class="pp-pill">-{{ discount }}%</span>
                <span class="pp-old">{{ formatPrice(view.rawPrice) }}</span>
              </template>
            </template>
            <span v-else class="skeleton pp-sk-price" />
          </div>
          <h1 v-if="view" class="pp-title">{{ view.name }}</h1>
          <div v-else class="pp-title"><span class="skeleton pp-sk-line" style="width: 100%" /><span class="skeleton pp-sk-line" style="width: 70%" /></div>

          <div v-if="view && !view.official" class="pp-rating">
            <NuxtLink :to="`/profile/${view.seller.username}/reviews`" class="pp-rating-link"><Rating :value="view.seller.rating" :size="16" /><span class="pp-rating-count">{{ view.seller.testimonials }} {{ plural(view.seller.testimonials, 'отзыв', 'отзыва', 'отзывов') }}</span></NuxtLink>
          </div>
          <div v-else-if="view?.official" class="pp-rating pp-official-tag"><Icon name="verified-rounded" :size="20" class="c-brand" /><span>Официально от Playerok</span></div>

          <div class="pp-buy-block">
            <div v-if="full?.obtainingType" class="pp-method">
              <div class="pp-method-title"><img src="/images/emojis/box.png" alt="" width="20" height="20" class="pp-emoji" /> Способ получения</div>
              <p class="pp-method-name">{{ full.obtainingType.name }}</p>
              <p v-if="full.obtainingType.description" class="pp-method-desc">{{ full.obtainingType.description }}</p>
            </div>
            <div v-else-if="!full" class="skeleton pp-method-sk" />
            <div class="pp-buy-wrap">
              <button v-if="canRepublish" type="button" class="pp-buy pp-priority" :disabled="changingStatus" @click="changeSaleStatus('republish')">
                {{ changingStatus ? 'Возвращаем в продажу…' : 'Выставить повторно' }}
              </button>
              <button v-else-if="pendingPriorityPayment || (canManagePriority && !(keepSetting?.enabled && full.status === 'SOLD'))" type="button" class="pp-buy pp-priority" :disabled="changingStatus || keepSaving || (full.status === 'SOLD' && !keepSetting && !keepLoadError)" @click="priorityOpen = true">
                {{ pendingPriorityPayment ? 'Перейти к оплате' : relisting ? (full.status === 'DRAFT' ? 'Выставить товар' : 'Выставить повторно') : full.priority === 'PREMIUM' ? 'Поднять в топ' : 'Поднять статус' }}
              </button>
              <template v-else-if="!isOwner">
                <button type="button" class="pp-buy" :disabled="!available" @click="buyOpen = true">{{ available ? 'Купить' : full ? 'Товар недоступен' : 'Купить' }}</button>
              </template>
              <template v-if="isOwner">
                <div v-if="canSetKeep || keepSetting?.enabled" class="pp-keep">
                  <div><label for="keep-in-sale">Оставлять в продаже</label>
                    <p v-if="keepSetting?.notice" id="keep-sale-hint" role="status">{{ keepSetting.notice }}</p>
                    <button v-if="keepLoadError" type="button" class="c-brand" @click="loadKeep">Повторить загрузку</button>
                  </div>
                  <UiSwitch id="keep-in-sale" aria-label="Оставлять в продаже" :aria-describedby="keepSetting?.notice ? 'keep-sale-hint' : undefined" :model-value="!!keepSetting?.enabled"
                    :disabled="!keepSetting || keepSaving || changingStatus" @update:model-value="saveKeep" />
                </div>
                <details v-if="canDiscontinue || canEdit" :key="full.id" ref="actionsMenu" class="pp-actions">
                  <summary>Действия с товаром <Icon name="chevron-down" :size="18" /></summary>
                  <NuxtLink v-if="canEdit" :to="`/products/${encodeURIComponent(full.slug)}/edit`">Редактировать</NuxtLink>
                  <button v-if="canDiscontinue" type="button" :disabled="changingStatus || keepSaving" @click="changeSaleStatus('discontinue')">{{ changingStatus ? 'Снимаем…' : 'Снять с продажи' }}</button>
                </details>
              </template>
            </div>
          </div>
          <button type="button" class="pp-guarantee" @click="guaranteeOpen = true"><span><img src="/images/emojis/Shield.png" alt="" width="20" height="20" class="pp-emoji" /> Гарантия Playerok</span><Icon name="chevron-right" :size="24" /></button>
        </aside>

        <!-- description + seller -->
        <div class="pp-details">
          <section class="pp-desc">
            <h2 class="pp-h2">Описание</h2>
            <div v-if="attrs.length" class="pp-attrs">
              <div v-for="a in attrs" :key="a.label" class="pp-attr"><span class="pp-attr-label">{{ a.label }}</span><span class="pp-attr-value">{{ a.value }}</span></div>
            </div>
            <div v-if="description.html" class="pp-text-wrap" :class="{ open: descOpen }">
              <div ref="descEl" class="pp-text" v-html="description.html" />
              <button v-if="descLong && !descOpen" type="button" class="pp-more" @click="descOpen = true">ещё</button>
            </div>
            <div v-else-if="!full" class="pp-attrs"><span v-for="w in [40, 60, 90, 75]" :key="w" class="skeleton pp-sk-line" :style="{ width: w + '%' }" /></div>
          </section>

          <section class="pp-seller">
            <h2 class="pp-h2">Продавец</h2>
            <NuxtLink v-if="view" :to="view.official ? '/' : profileLink(view.seller.username)" class="pp-seller-card">
              <img v-if="view.official && winter?.officialAvatar" :src="asset(`avatars/official/${theme}.png`)" alt="" width="56" height="56" class="event-official-avatar" />
              <UserAvatar v-else :name="view.seller.username" :src="sellerAvatars[0]" :fallback-src="sellerAvatars.slice(1)" :size="56"
                @unavailable="loadSellerAvatar" @resolved="rememberSellerAvatar" />
              <span class="pp-seller-meta">
                <span class="pp-seller-name">{{ view.official ? 'Playerok' : view.seller.username }}</span>
                <span v-if="!view.official" class="pp-seller-rating"><b>{{ view.seller.rating.toFixed(1) }}</b><Rating :value="view.seller.rating" :size="16" /><span class="c-brand">{{ view.seller.testimonials }} {{ plural(view.seller.testimonials, 'отзыв', 'отзыва', 'отзывов') }}</span></span>
              </span>
            </NuxtLink>
            <ul class="pp-safe">
              <li class="pp-safe-pay">
                <img src="/images/emojis/Lock.png" alt="" width="24" height="24" class="pp-safe-ico" />
                <span>Безопасная оплата</span>
                <div class="pp-pay-icons">
                  <img v-for="p in PAY" :key="p" :src="p" alt="" width="32" height="32" />
                  <Icon name="pay-visa" :size="32" /><Icon name="pay-mastercard" :size="32" /><Icon name="pay-mir" :size="32" />
                </div>
              </li>
              <li><span class="pp-check"><Icon name="check" :size="18" /></span>Возврат средств, если вы не получили товар</li>
              <li><span class="pp-check"><Icon name="check" :size="18" /></span>Возврат средств, если товар не соответствует описанию</li>
            </ul>
            <span class="pp-note">После покупки будет доступен чат с продавцом</span>
          </section>
        </div>
      </div>
    </div>

    <!-- reviews -->
    <template v-if="reviews.length">
      <div class="container pp-divider"><hr /></div>
      <section class="container pp-reviews">
        <div class="pp-sec-head">
          <h2 class="pp-h2">Отзывы о <span>{{ view?.seller.username }}</span></h2>
          <NuxtLink :to="`/profile/${view?.seller.username}/reviews`" class="pp-all">Все отзывы ({{ view?.seller.testimonials }})<Icon name="chevron-right" :size="24" /></NuxtLink>
        </div>
        <div class="pp-rev-sum">
          <span class="pp-rev-big">{{ (view?.seller.rating ?? 0).toFixed(1) }}</span>
          <span class="pp-rev-sum-r"><Rating :value="view?.seller.rating ?? 0" :size="24" /><span>{{ view?.seller.testimonials }} {{ plural(view?.seller.testimonials ?? 0, 'отзыв', 'отзыва', 'отзывов') }}</span></span>
        </div>
        <div class="pp-rev-list scroller">
          <article v-for="r in reviews.slice(0, 3)" :key="r.id" class="pp-rev">
            <div class="pp-rev-head">
              <span class="pp-rev-user"><UserAvatar :name="r.creator?.username || '?'" :src="r.creator?.avatarURL" :size="40" /><span class="pp-rev-name">{{ r.creator?.username }}</span></span>
              <span class="pp-rev-date">{{ humanDate(r.createdAt) }}</span>
            </div>
            <div class="pp-rev-stars"><Rating :value="r.rating" :size="40" /></div>
            <p v-if="r.text" class="pp-rev-text">{{ r.text }}</p>
            <NuxtLink v-if="r.deal?.item" :to="`/products/${r.deal.item.slug}`" class="pp-rev-item">
              <span class="pp-rev-img"><PImg v-if="r.deal.item.attachment?.url" :src="imgSize(r.deal.item.attachment.url, 96)" alt="" width="64" height="48" /></span>
              <span class="pp-rev-item-meta">
                <span class="pp-rev-price"><b :class="{ sale: r.deal.item.rawPrice > r.deal.item.price }">{{ formatPrice(r.deal.item.price) }}</b><template v-if="r.deal.item.rawPrice > r.deal.item.price"><span class="pill-discount pp-mini-pill">-{{ discountPercent(r.deal.item.price, r.deal.item.rawPrice) }}%</span><span class="price-old">{{ formatNumber(r.deal.item.rawPrice) }}</span></template></span>
                <span class="pp-rev-item-name">{{ r.deal.item.name }}</span>
              </span>
            </NuxtLink>
          </article>
        </div>
        <p class="pp-rev-note">Все отзывы оставлены после покупки товаров<Icon name="verified-rounded" :size="20" class="c-brand" /></p>
      </section>
    </template>

    <!-- seller's other items -->
    <template v-if="sellerItems.length">
      <div class="container pp-divider"><hr /></div>
      <section class="container pp-block">
        <div class="pp-sec-head">
          <h2 class="pp-h2 pp-h2-ico"><img src="/images/emojis/box.png" alt="" width="28" height="28" /> Другие товары продавца</h2>
          <NuxtLink :to="`/profile/${view?.seller.username}/products`" class="pp-all">Все товары<Icon name="chevron-right" :size="24" /></NuxtLink>
        </div>
        <div class="pp-row scroller"><ItemCard v-for="it in sellerItems" :key="it.id" :item="it" :show-game="false" class="pp-row-card" /></div>
      </section>
    </template>

    <!-- official items of this category -->
    <section v-if="official.items.length" class="container pp-official-wrap">
      <div class="pp-official">
        <div class="pp-sec-head pp-pad">
          <h2 class="pp-h2 pp-h2-ico"><Icon name="verified-rounded" :size="28" class="c-brand" /> Официально от Playerok</h2>
          <NuxtLink :to="`${catLink}?onlyOfficial=true`" class="pp-all">{{ official.count }}<Icon name="chevron-right" :size="24" /></NuxtLink>
        </div>
        <Carousel :gap="20" size="md" :step="600" class="pp-official-car"><ItemCard v-for="it in official.items" :key="it.id" :item="it" :show-game="false" class="pp-row-card" /></Carousel>
      </div>
    </section>

    <!-- recently viewed -->
    <section v-if="viewedShown.length" class="container pp-viewed-wrap">
      <div class="pp-viewed">
        <div class="pp-sec-head pp-pad">
          <h2 class="pp-h2 pp-h2-ico"><img src="/images/emojis/Eyes.png" alt="" width="28" height="28" /> Вы смотрели</h2>
          <button type="button" class="pp-reset" @click="viewedItems.clear()">Сбросить</button>
        </div>
        <div class="pp-row scroller"><ItemCard v-for="it in viewedShown" :key="it.id" :item="it" :show-game="false" class="pp-row-card" /></div>
      </div>
    </section>

    <!-- similar -->
    <section class="container pp-similar">
      <h2 class="pp-h2 pp-h2-ico pp-similar-title"><span class="pp-emoji-txt">🔎</span> Похожие товары</h2>
      <ItemGrid :items="similar" :loading="similarLoading" :has-more="similarHasMore" :show-game="false" :skeletons="10" @more="moreSimilar" />
    </section>

    <!-- full-screen image viewer -->
    <Teleport to="body">
      <Transition name="t-fade">
        <div v-if="viewer != null && view" class="pp-viewer" role="dialog" aria-label="Изображение" @click.self="viewer = null">
          <img :src="imgSize(view.images[viewer]!, 1400)" :alt="view.name" class="pp-viewer-img" />
          <button type="button" class="pp-viewer-close" aria-label="Закрыть" @click="viewer = null"><Icon name="close-thin" size="100%" /></button>
          <template v-if="view.images.length > 1">
            <button type="button" class="pp-nav pp-nav-prev pp-viewer-nav" aria-label="Предыдущее" @click="viewer = (viewer + view.images.length - 1) % view.images.length"><Icon name="arrow-left-circle" :size="24" /></button>
            <button type="button" class="pp-nav pp-nav-next pp-viewer-nav" aria-label="Следующее" @click="viewer = (viewer + 1) % view.images.length"><Icon name="arrow-right-circle" :size="24" /></button>
          </template>
        </div>
      </Transition>
    </Teleport>

    <BuyModal :open="buyOpen" :item="full" :view="view" @close="buyOpen = false" />
    <LazyItemPriorityModal
      v-if="full && (canManagePriority || pendingPriorityPayment || priorityOpen)"
      :open="priorityOpen"
      :item="full"
      :relisting="relisting"
      :pending-payment="pendingPriorityPayment"
      @close="priorityOpen = false"
      @updated="updatePriority"
    />
    <!-- "Гарантия Playerok" info dialog, as on the original -->
    <AppModal :open="guaranteeOpen" title="" @close="guaranteeOpen = false">
      <section class="pp-gd">
        <img src="/images/emojis/Shield.png" alt="" width="56" height="56" class="pp-gd-img" />
        <h3 class="pp-gd-title"><span>Гарантия</span><svg class="pp-gd-logo" viewBox="0 0 133 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Playerok"><use href="/sprite.svg#icon-logo" /></svg></h3>
        <p class="pp-gd-caption">Сделка защищена. Продавец не получит оплату, пока вы не подтвердите получение товара</p>
      </section>
      <template #footer><button type="button" class="pp-gd-ok" @click="guaranteeOpen = false">Понятно, спасибо</button></template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import type { CatalogItem } from '~/composables/useApi'
import { itemStatus, ITEM_STATUS_ACTIVE } from '~/utils/itemStatus'
import { itemDescription } from '#shared/utils/itemDescription'
import { canEditListing } from '#shared/utils/editListing'
import { catalogPosition, needsListingPlacement } from '#shared/utils/catalogPosition'

definePageMeta({ layout: 'game' })

const route = useRoute()
const router = useRouter()
const api = useApi()
const { winter, asset } = useSpecialEvent()
const { theme } = useTheme()
const requestFetch = useRequestFetch()
const { viewer: account, rememberAvatar } = useViewer()
const { peekUser, loadUser, link: profileLink } = useProfile()
const { show: showErrorToast } = useErrorToast()
const nuxtApp = useNuxtApp()
const slug = computed(() => String(route.params.slug))
const itemNav = useItemNav()
const viewedItems = useViewedItems()

/* ---------- item: instant from the card preview, full data in the background ---------- */
const itemRetry = useReadRetry('product')
const itemReq = useAsyncData(
  () => `item:${account.value?.id ?? ''}:${slug.value}`,
  async () => {
    const requestedSlug = slug.value
    const fetched = await loadItem(requestedSlug, requestFetch, itemRetry.onResponse, account.value?.id)
    return itemNav.reconcileEdit(requestedSlug, fetched)
  },
  { lazy: true, default: () => null, getCachedData(key, app, { cause }) {
    if (cause === 'initial') {
      const edited = itemNav.editedItem(slug.value)
      if (edited) return edited
    }
    if (app.isHydrating) return app.payload.data[key]
    if (cause !== 'refresh:manual' && cause !== 'refresh:hook') return app.static.data[key]
  } },
)
function refreshItem() {
  forgetLoadedItem(slug.value, account.value?.id)
  return itemReq.refresh()
}
itemRetry.refreshWhenReady(refreshItem)
const limited = computed(() => itemReq.error.value?.statusCode === 429)
if (import.meta.server) {
  await itemReq
  if (!itemReq.data.value && !limited.value) throw createError({ statusCode: 404, statusMessage: 'Товар не найден', fatal: true })
}
const { data: full, pending: fullPending } = itemReq
watch([fullPending, full], ([p, it]) => { if (import.meta.client && !p && !it && !limited.value) showError({ statusCode: 404, statusMessage: 'Товар не найден' }) })

interface ItemView {
  id: string; slug: string; name: string; price: number; rawPrice: number; images: string[]; official: boolean; automated: boolean
  game: { id: string; slug: string; name: string; logo: string } | null
  category: { id: string; slug: string; name: string } | null
  seller: { id: string; username: string; avatar: string | null; rating: number; testimonials: number }
}
const preview = computed(() => itemNav.previews.value[slug.value] ?? null)
const view = computed<ItemView | null>(() => {
  const f = full.value
  if (f) {
    return {
      id: f.id, slug: f.slug, name: f.name, price: f.price, rawPrice: f.rawPrice ?? f.price,
      images: f.isAttachmentsForbidden ? [] : (f.attachments || []).map((a: any) => a.url).filter(Boolean),
      official: (f.sellerType && f.sellerType !== 'USER') || f.user?.role === 'OFFICIAL_SELLER',
      automated: !!f.isAutomated,
      game: f.game ? { id: f.game.id, slug: f.game.slug, name: f.game.name, logo: f.game.logo?.url || '' } : null,
      category: f.category ? { id: f.category.id, slug: f.category.slug, name: f.category.name } : null,
      seller: { id: f.user?.id, username: f.user?.username || '', avatar: f.user?.avatarURL || null, rating: f.user?.rating ?? 0, testimonials: f.user?.testimonialCounter ?? 0 },
    }
  }
  const p = preview.value
  if (!p) return null
  return {
    id: p.id, slug: p.slug, name: p.name, price: p.price, rawPrice: p.rawPrice ?? p.price,
    images: p.attachment?.url && !p.isAttachmentsForbidden ? [p.attachment.url] : [],
    official: !!p.isOfficial || p.seller?.role === 'OFFICIAL_SELLER', automated: !!p.isAutomated,
    game: p.game ? { id: p.game.id, slug: p.game.slug, name: p.game.name, logo: p.game.logo?.url || '' } : null,
    category: p.category ? { id: p.category.id, slug: p.category.slug, name: p.category.name } : null,
    seller: { id: p.seller?.id, username: p.seller?.username || '', avatar: p.seller?.avatarUrl || null, rating: p.seller?.rating ?? 0, testimonials: p.seller?.testimonialCounter ?? 0 },
  }
})
const description = computed(() => itemDescription(full.value?.description ?? ''))
const discount = computed(() => (view.value ? discountPercent(view.value.price, view.value.rawPrice) : 0))
const available = computed(() => !!full.value && full.value.status === 'APPROVED')
const isOwner = computed(() => Boolean(account.value?.id && account.value.id === full.value?.user?.id))
type KeepSetting = { enabled: boolean; notice: string; priority: string }
const keepSetting = ref<KeepSetting | null>(null)
const keepSaving = ref(false)
const keepLoadError = ref(false)
const actionsMenu = ref<HTMLDetailsElement>()
const ownedId = computed(() => isOwner.value ? full.value?.id as string : '')
const canSetKeep = computed(() => isOwner.value && !full.value.deletedAt && [...ITEM_STATUS_ACTIVE, 'DRAFT'].includes(full.value.status))
let keepVersion = 0
async function loadKeep() {
  const id = ownedId.value
  if (!id || keepSaving.value) return
  const version = ++keepVersion
  try {
    const result = await $fetch<KeepSetting>('/api/seller/keep-in-sale', { query: { itemId: id }, retry: 0 })
    if (version === keepVersion) { keepSetting.value = result; keepLoadError.value = false }
  } catch { if (version === keepVersion) keepLoadError.value = true }
}
async function saveKeep(enabled: boolean) {
  if (!ownedId.value || keepSaving.value || !keepSetting.value) return
  const version = ++keepVersion
  keepSaving.value = true
  try {
    const updated = await $fetch<KeepSetting>('/api/seller/keep-in-sale', { method: 'PUT', body: { itemId: ownedId.value, enabled }, retry: 0 })
    if (version === keepVersion) keepSetting.value = updated
  } catch (error: any) { if (version === keepVersion) showErrorToast(error.data?.message || 'Не удалось сохранить настройку') }
  finally { if (version === keepVersion) keepSaving.value = false }
}
onMounted(() => watch([ownedId, () => account.value?.id], () => {
  keepVersion++
  keepSaving.value = false
  keepSetting.value = null
  keepLoadError.value = false
  void loadKeep()
}, { immediate: true }))
const canEdit = computed(() => isOwner.value && canEditListing(full.value))
const isOwnApproved = computed(() => isOwner.value && full.value?.status === 'APPROVED')
const remaining = useItemTimeRemaining(computed(() => isOwnApproved.value ? full.value?.statusExpirationDate : null))
const catalogSequence = computed(() => isOwnApproved.value ? catalogPosition(full.value?.sequence) : null)
const coverStatus = computed(() => {
  const item = full.value
  if (!item) return
  const status = itemStatus(item.status)
  if (!isOwner.value) {
    if (item.status === 'SOLD') {
      return item.buyer?.id && account.value?.id === item.buyer.id
        ? { label: 'Поздравляем с покупкой!', caption: 'Вы купили этот товар', tone: 'success' }
        : { label: 'Продан', tone: 'muted' }
    }
    if (view.value?.official && item.status === 'DISCONTINUED') return { label: 'Снят с продажи', tone: 'muted' }
    return
  }
  if (!status) return
  const relist = item.mayBePublished === false ? 'Вы не можете выставить товар повторно' : 'Вы можете выставить товар повторно, если это не нарушает условия продажи'
  switch (item.status) {
    case 'PENDING_MODERATION': return { ...status, label: 'В обработке', caption: 'Изменения вступят в силу после проверки' }
    case 'PENDING_APPROVAL': return { ...status, caption: 'Объявление будет опубликовано после обработки' }
    case 'APPROVED': return { ...status, caption: remaining.value ? `Осталось ${remaining.value}` : undefined }
    case 'DRAFT': return { ...status, caption: 'Выставите товар на продажу' }
    case 'SOLD':
    case 'EXPIRED': return { ...status, caption: relist, tone: 'muted' }
    case 'BLOCKED':
    case 'DECLINED': return { ...status, caption: item.statusDescription ? `Причина: ${item.statusDescription}` : undefined }
    default: return { ...status, caption: undefined }
  }
})
const relisting = computed(() => ['DRAFT', 'DECLINED', 'EXPIRED', 'SOLD'].includes(full.value?.status))
const canDiscontinue = computed(() => isOwner.value && !full.value.deletedAt && full.value.editable !== false &&
  ITEM_STATUS_ACTIVE.includes(full.value.status) && full.value.pauseAvailable !== false)
const canRepublish = computed(() => isOwner.value && !full.value.deletedAt && full.value.status === 'DISCONTINUED' && full.value.republishAvailable !== false)
const canManagePriority = computed(() => isOwner.value && !full.value.deletedAt && full.value.editable !== false &&
  full.value.mayBePublished !== false && (relisting.value || ITEM_STATUS_ACTIVE.includes(full.value.status)))
const pendingPriorityPayment = computed(() => {
  const payment = full.value?.statusPayment
  const url = payment?.props?.paymentURL
  return isOwner.value && payment?.status === 'PENDING' && typeof url === 'string' && /^https:\/\//i.test(url) ? url : ''
})
const statusPollInterval = computed(() => {
  if (!isOwner.value) return 0
  const { status, statusPayment } = full.value
  if (needsListingPlacement(full.value) || status === 'PENDING_APPROVAL' || status === 'PENDING_STATUS_PAYMENT' ||
      ['PENDING', 'PAID'].includes(statusPayment?.status) || (status === 'SOLD' && keepSetting.value?.enabled)) return 3_000
  return status === 'PENDING_MODERATION' ? 20_000 : keepSetting.value?.enabled ? 45_000 : 0
})
onMounted(() => watch([ownedId, statusPollInterval, () => isOwnApproved.value && needsListingPlacement(full.value), itemRetry.waiting],
  ([id, interval, missing, waiting], _, onCleanup) => {
    if (!id || !interval || waiting) return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    let delay = interval
    async function check() {
      if (!document.hidden && !fullPending.value && !changingStatus.value) {
        const previous = full.value
        const accountId = account.value?.id
        const currentSlug = slug.value
        forgetLoadedItem(currentSlug, accountId)
        const fresh = await loadItem(currentSlug, requestFetch, itemRetry.onResponse, accountId).catch(() => null)
        if (!active) return
        if (fresh?.id === id && fresh.user?.id === accountId && previous === full.value && !changingStatus.value) {
          full.value = itemNav.reconcileEdit(currentSlug, fresh)
        }
        if (keepSetting.value?.enabled) void loadKeep()
      }
      if (!active) return
      timer = setTimeout(check, delay)
      if (missing) delay = Math.min(delay * 2, 45_000)
    }
    timer = setTimeout(check, missing ? 0 : interval)
    onCleanup(() => { active = false; clearTimeout(timer) })
  }, { immediate: true }))
const catLink = computed(() => (view.value?.game && view.value.category ? `/${view.value.game.slug}/${view.value.category.slug}` : '/'))

useSeoMeta({
  title: () => (view.value ? `Купить ${view.value.name}${view.value.game ? ' для ' + view.value.game.name : ''}` : 'Товар'),
  description: () => (description.value.text || view.value?.name || '').slice(0, 160),
  ogImage: () => view.value?.images[0],
})

/* attributes: "Количество — 1500 робуксов", labels come from the category options */
const attrs = computed(() => {
  const f = full.value
  if (!f?.attributes) return []
  const opts: any[] = f.category?.options || []
  const out: Array<{ label: string; value: string }> = []
  for (const [field, raw] of Object.entries<any>(f.attributes)) {
    const vals = (Array.isArray(raw) ? raw : [raw]).map(String)
    const fieldOpts = opts.filter((o) => o.field === field)
    if (!fieldOpts.length) continue
    const label = fieldOpts[0].group || field
    const value = vals.map((v) => fieldOpts.find((o) => String(o.value) === v)?.label ?? v).join(', ')
    if (value) out.push({ label, value })
  }
  return out
})
const descEl = ref<HTMLElement | null>(null)
const descOpen = ref(false)
const descLong = ref(false)
watch(() => description.value.html, () => { descOpen.value = false })
onMounted(() => watch(descEl, (el, _, onCleanup) => {
  if (!el) { descLong.value = false; return }
  const measure = () => { descLong.value = el.scrollHeight > Number.parseFloat(getComputedStyle(el).lineHeight) * 5 }
  const resize = new ResizeObserver(measure)
  resize.observe(el)
  onCleanup(() => resize.disconnect())
  measure()
}, { immediate: true }))

/* ---------- gallery ---------- */
const track = ref<HTMLElement | null>(null)
const slide = ref(0)
const viewer = ref<number | null>(null)
function onSlide() { const n = track.value; if (n) slide.value = Math.round(n.scrollLeft / Math.max(1, n.clientWidth)) }
function goSlide(i: number) { const n = track.value; if (n) n.scrollTo({ left: i * n.clientWidth, behavior: 'smooth' }) }
watch(slug, () => { slide.value = 0; track.value?.scrollTo({ left: 0 }) })
function onKey(e: KeyboardEvent) {
  if (viewer.value == null || !view.value) return
  const n = view.value.images.length
  if (e.key === 'Escape') viewer.value = null
  else if (e.key === 'ArrowRight') viewer.value = (viewer.value + 1) % n
  else if (e.key === 'ArrowLeft') viewer.value = (viewer.value + n - 1) % n
}
const { lock, unlock } = useBodyLock()
watch(viewer, (v) => (v == null ? unlock() : lock()))
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

const buyOpen = ref(false)
const priorityOpen = ref(false)
const changingStatus = ref(false)
const guaranteeOpen = ref(false)
watch(slug, () => { priorityOpen.value = false; buyOpen.value = false })
watch(pendingPriorityPayment, (url, previous) => { if (!url && previous) priorityOpen.value = false })
function updatePriority(item: { id: string; slug?: string; status?: string; sequence?: number | null; statusExpirationDate?: string | null; pauseAvailable?: boolean; republishAvailable?: boolean }, previousId = item.id) {
  if (full.value?.id !== previousId) return
  if (item.id !== previousId && item.slug) {
    forgetLoadedItem(slug.value, account.value?.id)
    void navigateTo(`/products/${encodeURIComponent(item.slug)}`)
    return
  }
  const updated = { ...full.value, ...item }
  if (item.status && item.status !== full.value.status) {
    updated.pauseAvailable = item.pauseAvailable
    updated.republishAvailable = item.republishAvailable
    updated.sequence = item.sequence ?? null
    updated.statusExpirationDate = item.statusExpirationDate ?? null
  }
  full.value = updated
  rememberLoadedItem(updated)
  const ownerId = updated.user?.id
  if (ownerId) nuxtApp.runWithContext(() => clearNuxtData(key => key.startsWith(`profile-items:${ownerId}:`)))
}
useListingPublications(computed(() => keepSetting.value?.enabled ? ownedId.value : ''), publication => {
  if (!publication) { void refreshItem(); return }
  if (publication.previousId === ownedId.value) updatePriority(publication, publication.previousId)
})
async function changeSaleStatus(action: 'discontinue' | 'republish') {
  const id = full.value?.id
  if (!id || changingStatus.value || !(action === 'discontinue' ? canDiscontinue.value : canRepublish.value)) return
  changingStatus.value = true
  try {
    const result = await $fetch<{ status: string; pauseAvailable?: boolean; republishAvailable?: boolean; mayBePublished?: boolean }>('/api/seller/item-status', {
      method: 'POST', body: { itemId: id, action }, retry: 0,
    })
    updatePriority({ ...result, id })
    if (full.value?.id === id) {
      if (actionsMenu.value) actionsMenu.value.open = false
      if (action === 'discontinue') { ++keepVersion; keepSetting.value = { enabled: false, notice: '', priority: '' } }
    }
  } catch (cause) {
    const error = cause as { data?: { statusMessage?: string } }
    showErrorToast((cause as any).data?.message || error.data?.statusMessage || 'Не удалось изменить статус товара')
  } finally {
    changingStatus.value = false
  }
}
function back() { if (window.history.state?.back) router.back(); else router.push(catLink.value) }

/* ---------- lower sections: loaded after the page is on screen ---------- */
const sellerId = computed(() => full.value?.user?.id || '')
const catId = computed(() => full.value?.category?.id || '')
const { data: reviewsData } = useAsyncData(() => `item-reviews:${sellerId.value}`, () => (sellerId.value ? api.gql<any>('testimonials', { pagination: { first: 10 }, filter: { userId: sellerId.value, status: ['APPROVED'] } }).then((d) => d.testimonials.edges.map((e: any) => e.node)).catch(() => []) : Promise.resolve([])), { lazy: true, server: false, default: () => [] })
const reviews = computed<any[]>(() => (view.value?.official ? [] : reviewsData.value ?? []))

const { data: sellerItemsData } = useAsyncData(() => `item-seller:${sellerId.value}:${full.value?.id}`, () => (sellerId.value ? api.catalog('', { sellerIds: [sellerId.value], excludeItemIds: [full.value!.id] }, { size: 10 }).then((r) => r.items).catch(() => []) : Promise.resolve([])), { lazy: true, server: false, default: () => [] })
const sellerItems = computed<CatalogItem[]>(() => (view.value?.official ? [] : (sellerItemsData.value ?? []).slice(0, 5)))
const sellerAvatars = computed(() => {
  const seller = view.value?.seller
  if (!seller) return []
  const profile = peekUser(seller.username)
  const catalogSeller = sellerItems.value.find(item => item.seller?.id === seller.id && item.seller.avatarUrl)?.seller
  const previewSeller = preview.value?.seller
  const urls = [
    ...(account.value?.id === seller.id ? viewerAvatarURLs(account.value?.profile) : []),
    profile?.id === seller.id ? profile.avatarURL : null,
    profile?.id === seller.id ? profile.fallbackAvatarURL : null,
    seller.avatar,
    previewSeller?.id === seller.id ? previewSeller.avatarUrl : null,
    catalogSeller?.avatarUrl,
  ]
  return [...new Set(urls.filter((url): url is string => !!url))].map(url => imgSize(url, 112, 112))
})
let requestedAvatarFor = ''
function loadSellerAvatar() {
  const seller = view.value?.seller
  if (!seller?.id || !seller.username || view.value?.official || requestedAvatarFor === seller.id) return
  requestedAvatarFor = seller.id
  if (!peekUser(seller.username)) void loadUser(seller.username).catch(() => null)
}
function rememberSellerAvatar(url: string) {
  const seller = view.value?.seller
  if (seller?.id && account.value?.id === seller.id) rememberAvatar(seller.id, url)
}

const { data: officialData } = useAsyncData(() => `item-official:${catId.value}`, async () => {
  if (!catId.value) return { items: [], count: 0 }
  const [page, count] = await Promise.all([
    api.catalog('official', { gameCategoryIds: [catId.value] }, { size: 12 }).catch(() => null),
    api.countItems({ gameCategoryIds: [catId.value], onlyOfficial: true }).catch(() => null),
  ])
  return { items: (page?.items ?? []).filter((i) => i.id !== full.value?.id), count: count?.totalCount ?? 0 }
}, { lazy: true, server: false, default: () => ({ items: [] as CatalogItem[], count: 0 }) })
const official = computed(() => officialData.value ?? { items: [], count: 0 })

/* similar items: paged, infinite scroll via ItemGrid */
const similar = ref<CatalogItem[]>([])
const similarCursor = ref<string | undefined>()
const similarHasMore = ref(false)
const similarLoading = ref(true)
let similarSeq = 0
async function loadSimilar(reset: boolean) {
  const f = full.value
  if (!f?.id || !f.category?.id) return
  const my = reset ? ++similarSeq : similarSeq
  similarLoading.value = true
  try {
    const page = await api.catalog('similar', { itemId: f.id, gameCategoryId: f.category.id }, { size: 20, cursor: reset ? undefined : similarCursor.value })
    if (my !== similarSeq) return
    const seen = new Set(reset ? [] : similar.value.map((i) => i.id))
    const fresh = page.items.filter((i) => !seen.has(i.id) && i.id !== f.id)
    similar.value = reset ? fresh : [...similar.value, ...fresh]
    similarCursor.value = page.endCursor
    similarHasMore.value = page.hasNextPage
  } catch { if (my === similarSeq && reset) similar.value = [] } finally {
    if (my === similarSeq) similarLoading.value = false
  }
}
function moreSimilar() { if (!similarLoading.value && similarHasMore.value) loadSimilar(false) }
watch(() => full.value?.id, (id) => { if (import.meta.client && id) { similar.value = []; loadSimilar(true) } }, { immediate: true })

/* recently viewed: this item goes to the top of the list, the panel shows the others */
const viewedShown = computed(() => viewedItems.list.value.filter((i) => i.slug !== slug.value).slice(0, 5))
function toCatalogItem(f: any): CatalogItem {
  return {
    id: f.id, slug: f.slug, name: f.name, price: f.price, rawPrice: f.rawPrice ?? f.price, feeMultiplier: f.feeMultiplier ?? 0, priority: 'DEFAULT', priorityPosition: 0,
    sellerType: f.sellerType, isOfficial: view.value?.official ?? false, isAutomated: !!f.isAutomated, dealsCounter: null, approvalDate: '', createdAt: '',
    attachment: f.attachments?.[0] ? { id: f.attachments[0].id, url: f.attachments[0].url } : null, isAttachmentsForbidden: !!f.isAttachmentsForbidden, quantity: null,
    seller: { id: f.user?.id, username: f.user?.username, role: f.user?.role, avatarUrl: f.user?.avatarURL, rating: f.user?.rating ?? 0, testimonialCounter: f.user?.testimonialCounter ?? 0, createdAt: f.user?.createdAt },
    game: { id: f.game?.id, name: f.game?.name, slug: f.game?.slug, type: f.game?.type, logo: f.game?.logo ? { id: f.game.logo.id, url: f.game.logo.url } : null },
    category: { id: f.category?.id, name: f.category?.name, slug: f.category?.slug, useCustomObtaining: !!f.category?.useCustomObtaining },
  }
}
onMounted(() => viewedItems.read())
watch(full, (f) => { if (import.meta.client && f) viewedItems.add(toCatalogItem(f)) }, { immediate: true })

/* "Сегодня в 22:17" / "Вчера в 9:05" / "9 декабря в 22:17" */

const PAY = ['/images/icons/card-ru.svg', '/images/icons/card.png', '/images/icons/SBP.svg', '/images/icons/card-by.svg', '/images/icons/card-kz.svg']
</script>

<style scoped>
.pp { display: flex; flex-direction: column; padding-bottom: 32px; }
.event-official-avatar { border-radius: 50%; object-fit: cover; }

/* back + game */
.pp-top { display: flex; align-items: center; padding-top: 12px; padding-bottom: 12px; }
.pp-back { display: grid; place-items: center; margin-right: 12px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.pp-back:hover { color: var(--brand); }
.pp-game { display: flex; align-items: center; min-width: 0; }
.pp-game-logo { flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; overflow: hidden; background: var(--bg-tertiary); }
.pp-game-logo img { width: 100%; height: 100%; object-fit: cover; }
.pp-game-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; margin-left: 8px; }
.pp-game-name { font-size: 14px; line-height: 140%; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pp-game-cat { font-size: 12px; line-height: 130%; }
.pp-sk-line { display: block; height: 14px; border-radius: 6px; }

/* layout: slider / aside / details, like the original grid areas */
.pp-wrap { padding-left: 0; padding-right: 0; }
.pp-grid { position: relative; display: flex; flex-direction: column; }
.pp-slider { position: relative; }
.pp-track { width: 100%; scroll-snap-type: x mandatory; background: var(--bg-tertiary); }
.pp-slide { position: relative; flex: 0 0 100%; width: 100%; aspect-ratio: 4 / 3; padding: 0; scroll-snap-align: start; cursor: zoom-in; user-select: none; }
.pp-slide :deep(.pimg) { position: absolute; inset: 0; border-radius: 0; }
.pp-slide-sk { position: absolute; inset: 0; border-radius: 0; }
.pp-noimg { position: absolute; inset: 0; display: grid; place-items: center; color: var(--text-tertiary); }
.pp-nav { position: absolute; top: 50%; z-index: 2; display: none; place-items: center; width: 52px; height: 52px; margin-top: -26px; border-radius: 50%; border: 2px solid var(--border-tertiary); background: var(--pop-bg); color: var(--text-primary); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); opacity: 0; transition: opacity .2s var(--ease-out), color .15s, border-color .15s; }
.pp-nav:hover { color: var(--brand); border-color: var(--brand); }
.pp-nav:disabled { opacity: 0 !important; pointer-events: none; }
.pp-nav-prev { left: 16px; }
.pp-nav-next { right: 16px; }
.pp-slider:hover .pp-nav { opacity: 1; }
.pp-dots { position: absolute; left: 0; right: 0; bottom: 12px; display: flex; justify-content: center; gap: 6px; pointer-events: none; }
.pp-dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .45); transition: width .25s var(--ease-out), background-color .2s; }
.pp-dot.on { width: 18px; border-radius: 3px; background: #fff; }

.pp-aside { display: flex; flex-direction: column; margin-top: 16px; padding: 0 16px; }
.pp-price-row { display: flex; align-items: center; margin-bottom: 8px; overflow: hidden; }
.pp-price { color: var(--green); font-size: 20px; line-height: 140%; font-weight: 700; white-space: nowrap; }
.pp-pill { display: inline-flex; align-items: center; margin-left: 8px; padding: 0 5px; border-radius: 12px; background: linear-gradient(258.33deg, #00BBFF 0%, #00C2B5 50%, #00A838 100%); color: #fff; font-size: 14px; line-height: 170%; font-weight: 700; white-space: nowrap; }
.pp-old { position: relative; align-self: flex-end; margin-left: 8px; color: var(--gray-2); font-size: 14px; line-height: 170%; white-space: nowrap; }
.pp-old::after { content: ''; position: absolute; left: 0; right: 0; top: calc(50% - 1px); height: 2px; background: var(--gray-3); opacity: .7; }
.pp-sk-price { display: block; width: 160px; height: 28px; border-radius: 8px; }
.pp-title { display: flex; flex-direction: column; gap: 6px; margin: 0; font-size: 16px; line-height: 160%; font-weight: 400; word-break: break-word; }
.pp-rating { margin-top: 4px; }
.pp-rating-link { display: inline-flex; align-items: center; gap: 6px; }
.pp-rating-count { align-self: flex-end; color: var(--brand); font-size: 14px; line-height: 170%; }
.pp-official-tag { display: flex; align-items: center; gap: 6px; font-size: 14px; line-height: 170%; color: var(--text-secondary); }
.pp-buy-block { display: flex; flex-direction: column; margin-top: 16px; }
.pp-method { margin-bottom: 16px; padding: 12px 16px; border-radius: 8px; background: var(--bg-tertiary); }
.pp-method-title { display: flex; align-items: center; gap: 4px; font-size: 16px; line-height: 155%; font-weight: 600; }
.pp-emoji { display: inline-block; width: 1em; height: 1em; vertical-align: -.125em; }
.pp-method-name { margin: 2px 0 0; font-size: 14px; line-height: 170%; }
.pp-method-desc { margin: 0; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.pp-method-sk { height: 96px; margin-bottom: 16px; border-radius: 8px; }
.pp-buy-wrap { position: relative; display: flex; flex-direction: column; width: 100%; }
.pp-buy { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: linear-gradient(258.33deg, #00BBFF 0%, #00C2B5 50%, #00A838 100%); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; text-align: center; box-shadow: inset 0 -2px 0 #007533; transition: filter .15s var(--ease-default), transform .1s var(--ease-out); }
.pp-buy:hover { filter: brightness(1.06); }
.pp-buy:not(:disabled):active { transform: translateY(2px); box-shadow: none; }
.pp-buy:disabled { background: var(--gray-3); box-shadow: none; cursor: not-allowed; filter: none; }
.pp-buy.pp-priority { background: var(--btn); box-shadow: inset 0 -2px 0 var(--btn-shadow); }
.pp-keep { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--border-tertiary); }
.pp-keep label, .pp-actions summary { font-size: 14px; font-weight: 600; cursor: pointer; }
.pp-keep p { margin-top: 3px; color: var(--text-secondary); font-size: 12px; line-height: 1.45; }
.pp-keep button:disabled { opacity: .55; cursor: default; }
.pp-actions summary { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; list-style: none; }
.pp-actions summary::-webkit-details-marker { display: none; }
.pp-actions[open] summary svg { transform: rotate(180deg); }
.pp-actions a, .pp-actions button { display: block; width: 100%; padding: 9px 12px; border-radius: 8px; text-align: left; font-size: 14px; }
.pp-actions a:hover, .pp-actions button:hover { background: var(--bg-tertiary); }
.pp-actions button { color: var(--red); }
.pp-cover-status { display: grid; justify-items: center; gap: 4px; padding: 16px; background: var(--bg-tertiary); text-align: center; }
.pp-cover-status strong { font-size: 20px; line-height: 1.4; }
.pp-cover-status p { color: var(--text-secondary); font-size: 14px; }
.pp-cover-status.tone-info strong { color: var(--brand); }
.pp-cover-status.tone-error strong { color: var(--red); }
.pp-cover-status.tone-muted strong { color: var(--text-secondary); }
.pp-cover-status.tone-success strong { color: var(--green); }
.pp-guarantee { display: flex; align-items: center; justify-content: space-between; margin-top: 16px; font-size: 16px; line-height: 160%; color: var(--text-primary); transition: color .15s var(--ease-default); }
.pp-guarantee:hover { color: var(--brand); }
.pp-gd { display: flex; flex-direction: column; align-items: center; text-align: center; }
.pp-gd-img { width: 56px; height: 56px; }
.pp-gd-title { display: flex; align-items: center; margin: 12px 0 0; font-size: 20px; line-height: 22px; font-weight: 700; }
.pp-gd-logo { width: 90px; height: 22px; margin-left: 6px; color: var(--brand); }
.pp-gd-caption { margin: 6px 0 0; color: var(--gray-2); font-size: 14px; line-height: 170%; }
.pp-gd-ok { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); }
.pp-gd-ok:hover { background: var(--btn-hover); }

.pp-details { display: flex; flex-direction: column; margin-top: 32px; padding: 0 16px; }
.pp-h2 { margin: 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.pp-h2-ico { display: flex; align-items: center; gap: 8px; }
.pp-h2-ico img { width: 24px; height: 24px; }
.pp-desc { display: flex; flex-direction: column; gap: 16px; }
.pp-attrs { display: flex; flex-direction: column; gap: 12px; }
.pp-attr { display: flex; flex-direction: column; }
.pp-attr-label { color: var(--gray-2); font-size: 12px; line-height: 170%; }
.pp-attr-value { font-size: 16px; line-height: 24px; }
.pp-text-wrap { position: relative; max-height: 120px; overflow: hidden; }
.pp-text-wrap.open { max-height: none; }
.pp-text { font-size: 16px; line-height: 24px; white-space: pre-wrap; word-break: break-word; }
.pp-text :deep(a) { color: var(--brand); }
.pp-text :deep(a:hover) { text-decoration: underline; }
.pp-text :deep(ul), .pp-text :deep(ol) { padding-inline-start: 24px; }
.pp-text :deep(ul) { list-style: disc; }
.pp-text :deep(ol) { list-style: decimal; }
.pp-more { position: absolute; right: 0; bottom: 0; padding-left: 16px; background: var(--bg-primary); box-shadow: -16px 0 16px var(--bg-primary); color: var(--brand); font-size: 16px; line-height: 24px; }
.pp-seller { display: flex; flex-direction: column; margin-top: 40px; }
.pp-seller-card { display: flex; align-items: center; gap: 12px; margin-top: 16px; }
.pp-seller-meta { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.pp-seller-name { font-size: 16px; line-height: 155%; font-weight: 600; }
.pp-seller-rating { display: flex; align-items: center; gap: 6px; font-size: 14px; }
.pp-safe { display: flex; flex-direction: column; gap: 12px; margin: 16px 0 0; padding: 0; }
.pp-safe li { position: relative; display: flex; flex-wrap: wrap; align-items: center; padding-left: 36px; font-size: 14px; line-height: 160%; }
.pp-safe-ico { position: absolute; left: 0; top: 0; width: 24px; height: 24px; }
.pp-pay-icons { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; width: 100%; margin-top: 4px; }
.pp-pay-icons img, .pp-pay-icons :deep(svg) { width: 32px; height: 32px; object-fit: contain; }
.pp-check { position: absolute; left: 0; top: 0; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; background: var(--btn); color: #fff; }
.pp-note { margin-top: 16px; color: var(--gray-2); font-size: 12px; line-height: 170%; }

/* lower sections */
.pp-divider hr { margin: 32px 0 0; border: 0; border-top: 1px solid var(--border-tertiary); }
.pp-sec-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
.pp-all { display: inline-flex; align-items: center; flex-shrink: 0; font-size: 14px; line-height: 160%; color: var(--text-primary); transition: color .15s var(--ease-default); }
.pp-all:hover { color: var(--brand); }
.pp-reviews { padding-top: 32px; }
.pp-rev-sum { display: flex; align-items: center; margin-bottom: 20px; }
.pp-rev-big { font-size: 40px; line-height: 1; font-weight: 700; }
.pp-rev-sum-r { display: flex; flex-direction: column; gap: 2px; margin-left: 12px; color: var(--gray-2); font-size: 14px; }
.pp-rev-list { gap: 16px; margin: 0 -16px; padding: 0 16px; scroll-padding: 0 16px; }
.pp-rev { display: flex; flex-direction: column; flex: 0 0 300px; padding: 16px; border-radius: 8px; background: var(--bg-tertiary); }
.pp-rev-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 16px; }
.pp-rev-user { display: flex; align-items: center; gap: 10px; min-width: 0; }
.pp-rev-name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pp-rev-date { flex-shrink: 0; color: var(--gray-2); font-size: 12px; }
.pp-rev-stars { display: flex; align-items: center; justify-content: center; height: 52px; }
.pp-rev-text { margin: 12px 0 0; font-size: 14px; line-height: 160%; }
.pp-rev-item { display: flex; align-items: center; gap: 12px; margin-top: 16px; min-width: 0; }
.pp-rev-img { flex-shrink: 0; width: 80px; height: 60px; border-radius: 8px; overflow: hidden; background: var(--bg-quaternary); }
.pp-rev-item-meta { display: flex; flex-direction: column; min-width: 0; }
.pp-rev-price { display: flex; align-items: center; gap: 8px; height: 28px; font-size: 16px; white-space: nowrap; }
.pp-rev-price b { font-size: 18px; }
.pp-rev-price b.sale { color: var(--red); }
.pp-mini-pill { font-size: 12px; line-height: 16px; }
.pp-rev-item-name { font-size: 14px; line-height: 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pp-rev-item-name { -webkit-mask-image: linear-gradient(to right, #000 80%, transparent); mask-image: linear-gradient(to right, #000 80%, transparent); text-overflow: clip; }
.pp-rev-note { display: flex; align-items: center; gap: 8px; margin: 20px 0 0; color: var(--gray-2); font-size: 12px; }
.pp-block { padding-top: 32px; }
.pp-row { gap: 16px; margin: 0 -16px; padding: 0 16px; scroll-padding: 0 16px; }
.pp-row-card { flex: 0 0 156px; }
.pp-official-wrap { margin-top: 32px; }
.pp-official { display: flex; flex-direction: column; margin: 0 -16px; padding: 16px 0 0; background: linear-gradient(to bottom, rgba(23, 59, 144, .4) 25%, rgba(20, 22, 26, .4) 100%); }
.pp-pad { padding: 0 16px; }
.pp-official-car { padding: 0 16px; }
.pp-official-car :deep(.car-track) { scroll-padding: 0 16px; }
.pp-viewed-wrap { margin-top: 32px; }
.pp-viewed { margin: 0 -16px; padding: 16px 0; background: var(--bg-secondary); }
.pp-reset { color: var(--brand); font-size: 14px; }
.pp-similar { padding-top: 32px; }
.pp-similar-title { margin-bottom: 20px; }
.pp-emoji-txt { font-size: .9em; }

/* image viewer */
.pp-viewer { position: fixed; inset: 0; z-index: 1400; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .9); }
.pp-viewer-img { max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px; }
.pp-viewer-close { position: absolute; top: 16px; right: 16px; width: 32px; height: 32px; color: #fff; }
.pp-viewer-nav { display: grid; opacity: 1; }

@media (min-width: 720px) {
  .pp-top { padding-top: 20px; padding-bottom: 20px; }
  .pp-back { margin-right: 20px; }
  .pp-game { align-items: flex-start; }
  .pp-game-logo { width: 40px; height: 40px; border-radius: 12px; }
  .pp-game-meta { margin-left: 12px; }
  .pp-game-name { font-size: 16px; line-height: 125%; }
  .pp-game-cat { font-size: 14px; line-height: 170%; }
  .pp-aside, .pp-details { padding: 0 20px; }
  .pp-cover-status { padding: 20px; gap: 8px; }
  .pp-price { font-size: 24px; line-height: 135%; }
  .pp-pill { margin-left: 12px; border-radius: 16px; font-size: 16px; line-height: 160%; }
  .pp-old { margin-left: 12px; font-size: 16px; line-height: 160%; }
  .pp-title { font-size: 18px; line-height: 155%; }
  .pp-rating { margin-top: 8px; }
  .pp-rating-link { gap: 8px; }
  .pp-rating-count { font-size: 16px; line-height: 160%; }
  .pp-buy-block { margin-top: 20px; }
  .pp-method { padding: 16px 20px; }
  .pp-method-title { font-size: 18px; }
  .pp-method-name { font-size: 16px; line-height: 160%; }
  .pp-method-desc { font-size: 14px; }
  .pp-buy { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
  .pp-guarantee { font-size: 18px; }
  .pp-gd-title { margin-top: 16px; font-size: 24px; line-height: 28px; }
  .pp-gd-logo { width: 105px; height: 26px; }
  .pp-gd-caption { margin-top: 12px; }
  .pp-gd-ok { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
  .pp-guarantee > span { font-size: 16px; }
  .pp-details { margin-top: 40px; }
  .pp-h2 { font-size: 24px; line-height: 135%; }
  .pp-h2-ico img { width: 28px; height: 28px; }
  .pp-desc { gap: 20px; }
  .pp-attrs { gap: 16px; }
  .pp-attr-label { font-size: 14px; }
  .pp-attr-value, .pp-text, .pp-more { font-size: 18px; line-height: 28px; }
  .pp-text-wrap { max-height: 140px; }
  .pp-seller { margin-top: 52px; }
  .pp-seller-card { margin-top: 20px; }
  .pp-seller-name { font-size: 18px; }
  .pp-safe { margin-top: 20px; gap: 16px; }
  .pp-safe li { font-size: 16px; }
  .pp-pay-icons { gap: 12px; }
  .pp-note { margin-top: 20px; font-size: 14px; }
  .pp-divider hr { margin-top: 40px; }
  .pp-sec-head { margin-bottom: 20px; }
  .pp-all { font-size: 18px; }
  .pp-reviews, .pp-block, .pp-similar { padding-top: 40px; }
  .pp-rev-sum { margin-bottom: 24px; }
  .pp-rev-big { font-size: 52px; }
  .pp-rev-sum-r { font-size: 16px; }
  .pp-rev-list, .pp-row { gap: 20px; margin: 0 -20px; padding: 0 20px; scroll-padding: 0 20px; }
  .pp-rev { flex-basis: 420px; padding: 20px; }
  .pp-rev-name { font-size: 16px; }
  .pp-rev-date { font-size: 14px; }
  .pp-rev-img { width: 99px; height: 74px; }
  .pp-rev-item-name { font-size: 16px; line-height: 24px; }
  .pp-rev-note { margin-top: 24px; font-size: 14px; }
  .pp-row-card { flex-basis: 229px; }
  .pp-official, .pp-viewed { margin: 0 -20px; }
  .pp-pad, .pp-official-car { padding: 0 20px; }
  .pp-official-wrap, .pp-viewed-wrap { margin-top: 40px; }
  .pp-similar-title { margin-bottom: 28px; }
}

@media (min-width: 1024px) {
  .pp-top { padding-top: 0; padding-bottom: 24px; }
  .pp-wrap { padding-left: 20px; padding-right: 20px; }
  .pp-cover-status { margin-bottom: 32px; border-radius: 8px; }
  .pp-grid { display: grid; grid-template-areas: 'slider aside' 'details aside'; grid-template-columns: minmax(0, 1fr) 398px; column-gap: 20px; }
  .pp-slider { grid-area: slider; border-radius: 8px; overflow: hidden; }
  .pp-nav { display: grid; }
  .pp-aside { grid-area: aside; align-self: start; position: sticky; top: 96px; margin-top: -20px; padding: 20px 0 0; }
  .pp-buy-block { margin-top: 24px; }
  .pp-guarantee { justify-content: flex-start; gap: 4px; }
  .pp-details { grid-area: details; padding: 0; }
  .pp-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; padding: 0; overflow: visible; }
  .pp-row-card { flex: none; }
  .pp-rev-list { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; padding: 0; overflow: visible; }
  .pp-official, .pp-viewed { margin: 0; }
  .pp-official-car :deep(.pp-row-card) { flex: 0 0 calc((100% - 60px) / 4); }
}
@media (min-width: 1440px) {
  .pp-cover-status { margin-bottom: 40px; }
  .pp-grid { grid-template-columns: minmax(0, 1fr) 441px; column-gap: 84px; }
  .pp-row { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .pp-official { padding: 32px 0 20px; border-radius: 16px; }
  .pp-pad, .pp-official-car { padding: 0 32px; }
  .pp-official-car :deep(.pp-row-card) { flex-basis: calc((100% - 80px) / 5); }
  .pp-viewed { padding: 28px 0; border-radius: 8px; }
  .pp-viewed .pp-row { padding: 0 32px; }
}
</style>
