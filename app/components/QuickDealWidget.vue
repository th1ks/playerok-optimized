<template>
  <section class="qd" aria-label="Быстрая покупка">
    <!-- service switcher: horizontal pill on mobile, vertical pill from 1024px -->
    <div v-if="widgets.length > 1" class="qd-tabs" role="tablist">
      <button v-for="w in widgets" :key="w.id" type="button" role="tab" class="qd-tab" :class="{ on: w.id === active.id }" :title="w.tabTitle || w.title" :aria-label="w.tabTitle || w.title" :aria-selected="w.id === active.id" @click="select(w)">
        <img :src="tabIcon(w)" alt="" width="32" height="32" class="qd-tab-img" />
        <span v-if="winter?.newBadge && w.isNew" class="event-new-badge">Новое</span>
      </button>
    </div>

    <div class="qd-card">
      <form class="qd-form" @submit.prevent="buy">
        <div class="qd-cover">
          <PImg :key="cover" :src="cover" :alt="active.title" width="296" height="222" eager />
          <SpecialEventFrame v-if="winter?.topUpWidget.coverMask" kind="top-up-widget" />
        </div>

        <div class="qd-body">
          <div class="qd-top">
            <div class="qd-head">
              <div class="qd-head-l">
                <h3 class="qd-title">{{ active.title }}</h3>
                <span v-if="isSteam" class="qd-fee only-lg">{{ feePercent }}%</span>
                <div v-if="isTg && premiumEnabled" class="qd-seg only-xl">
                  <button v-for="m in TG_MODES" :key="m.id" type="button" class="qd-seg-btn" :class="{ on: tgMode === m.id }" :aria-pressed="tgMode === m.id" @click="tgMode = m.id"><img :src="m.icon" alt="" width="24" height="24" />{{ m.name }}</button>
                </div>
              </div>
              <div v-if="isSteam" class="qd-note only-xl"><span>Комиссия</span><span class="qd-fee">{{ feePercent }}%</span></div>
              <button v-if="isSteam" type="button" class="qd-promo only-lg" :class="{ applied: promoCode }" @click="promoOpen = true">Ввести промокод<Icon name="chevron-right" :size="24" /></button>
              <div v-if="isTg && tgMode === 'stars'" class="qd-note only-lg"><span>1</span><img :src="STAR" alt="звезда" width="20" height="20" /><span>=</span><span>{{ starRate }}&nbsp;₽</span></div>
            </div>
            <div class="qd-badges below-lg">
              <span v-if="automated" class="qd-badge qd-badge-auto"><Icon name="boost-filled" /><span>Автовыдача</span></span>
              <span v-if="official" class="qd-badge qd-badge-official"><Icon name="verified-rounded" /><span>Playerok</span></span>
            </div>
          </div>

          <div v-if="isTg && premiumEnabled" class="qd-seg below-xl">
            <button v-for="m in TG_MODES" :key="m.id" type="button" class="qd-seg-btn" :class="{ on: tgMode === m.id }" :aria-pressed="tgMode === m.id" @click="tgMode = m.id"><img :src="m.icon" alt="" width="24" height="24" />{{ m.name }}</button>
          </div>

          <div :key="active.id + ':' + tgMode" class="qd-content reveal">
            <div class="qd-inputs">
              <!-- Steam -->
              <template v-if="isSteam">
                <label class="fi">
                  <input v-model.trim="login" class="fi-input qd-pr" name="account" placeholder="Логин Steam" autocomplete="off" spellcheck="false" maxlength="64" />
                  <span class="fi-label"><span>Логин Steam</span></span>
                  <span class="qd-fi-ico" title="Логин — это то, что вы вводите при входе в Steam"><Icon name="info" :size="24" /></span>
                </label>
                <div class="fi qd-amount" :class="{ float: !!amountStr }">
                  <input class="fi-input" name="amount" inputmode="decimal" placeholder="Сумма" autocomplete="off" :value="amountFmt" @input="onAmount" />
                  <span class="fi-label"><span>Сумма</span></span>
                  <div v-if="amountStr" class="fi-suffix" aria-hidden="true"><span class="ghost">{{ amountFmt }}</span><span>&nbsp;{{ sign }}</span></div>
                  <div class="qd-cur" role="radiogroup" aria-label="Валюта">
                    <button v-for="c in currencies.filter(c => steamConfig?.rates[c.code])" :key="c.code" type="button" role="radio" class="qd-cur-btn" :class="{ on: currency === c.code }" :aria-checked="currency === c.code" :title="c.code" @click="chooseCurrency(c.code)"><Icon :name="c.icon" :size="24" /></button>
                  </div>
                </div>
              </template>

              <!-- Telegram -->
              <template v-else-if="isTg">
                <div>
                  <label class="fi float">
                    <input class="fi-input" :class="{ 'qd-invalid': tgUserError }" name="username" placeholder="Имя пользователя"
                      autocomplete="off" spellcheck="false" maxlength="33" :value="'@' + tgUser"
                      :aria-invalid="!!tgUserError" :aria-describedby="tgUserError ? tgErrorId : undefined" @input="onTgUser" />
                    <span class="fi-label"><span>Имя пользователя</span></span>
                    <div v-if="!tgUser" class="fi-suffix qd-ghost-ph" aria-hidden="true"><span class="ghost">@</span><span>username</span></div>
                  </label>
                  <p v-if="tgUserError" :id="tgErrorId" class="qd-field-error" role="alert">{{ tgUserError }}</p>
                </div>
                <div v-if="tgMode === 'stars'" class="fi" :class="{ float: !!starsStr }">
                  <input class="fi-input" name="amount" inputmode="numeric" placeholder="Количество" autocomplete="off" maxlength="6" :value="starsStr" @input="onStars" />
                  <span class="fi-label"><span>Количество</span></span>
                  <div v-if="starsStr" class="fi-suffix" aria-hidden="true"><span class="ghost">{{ starsStr }}</span><img :src="STAR" alt="" width="20" height="20" class="qd-star" /></div>
                </div>
                <FieldSelect v-else v-model="premiumSel" :options="premiumOptions" label="Срок подписки" />
              </template>

              <!-- Regular offers -->
              <template v-else>
                <FieldSelect v-for="a in attrs" :key="a.key" :model-value="selected[a.key] || ''" :options="valuesFor(a.key)" :label="a.label" @update:model-value="(v: string) => pick(a.key, v)" />
                <label v-for="f in inlineFields" :key="f.key" class="fi">
                  <input v-model.trim="obtain[f.key]" class="fi-input" :placeholder="f.label" autocomplete="off" />
                  <span class="fi-label"><span>{{ f.label }}</span></span>
                </label>
              </template>
            </div>

            <div class="qd-info">
              <div class="qd-badges from-lg">
                <span v-if="automated" class="qd-badge qd-badge-auto"><Icon name="boost-filled" /><span>Автовыдача</span></span>
                <span v-if="official" class="qd-badge qd-badge-official"><Icon name="verified-rounded" /><span>Playerok</span></span>
              </div>
              <div v-if="isSteam" class="qd-info-r not-lg">
                <div class="qd-note below-lg"><span>Комиссия</span><span class="qd-fee">{{ feePercent }}%</span></div>
                <button type="button" class="qd-promo" :class="{ applied: promoCode }" @click="promoOpen = true">Ввести промокод<Icon name="chevron-right" :size="24" /></button>
              </div>
              <div v-else-if="isTg && tgMode === 'stars'" class="qd-info-r qd-info-end not-lg">
                <div class="qd-note"><span>1</span><img :src="STAR" alt="звезда" width="20" height="20" /><span>=</span><span>{{ starRate }}&nbsp;₽</span></div>
              </div>
            </div>

            <div class="qd-submit">
              <div class="qd-submit-in">
                <button type="submit" class="qd-pay" :class="{ steam: isSteam, tg: isTg }" :disabled="!canBuy || preparing" :aria-busy="preparing">
                  <span v-if="preparing" class="skeleton skeleton-action" aria-hidden="true" />
                  <span :class="{ 'sr-only': preparing }">Оплатить {{ isTg ? formatTopUpAmount(price) : formatPrice(price) }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
      <p v-if="checkoutError" class="qd-field-error" role="alert">{{ checkoutError }}</p>
    </div>
    <LazyBuyModal v-if="checkout" :open="checkoutOpen" :item="null" :view="{ price: checkoutPrice, slug: '' }" :quick-deal="checkout" @close="checkoutOpen = false" />
    <TopUpPaymentModal v-if="topUp" :open="topUpOpen" :order="topUp.order" :initial-quote="topUp.quote" :preview="steamPaymentPreview"
      @close="topUpOpen = false" @invalid-username="rejectedTgUser = $event" />
    <SteamPromoModal v-model:open="promoOpen" v-model:code="promoCode" />
  </section>
</template>

<script setup lang="ts">
import SteamPromoModal from './SteamPromoModal.vue'
import TopUpPaymentModal from './TopUpPaymentModal.vue'
import type { QuickDealCheckout, QuickDealField } from '#shared/utils/quickDealCheckout'
import { formatTopUpAmount, steamTopUpPrice, topUpProvidersForAmount, TELEGRAM_USERNAME_MIN_LENGTH, validTelegramUsername, type SteamCurrency, type SteamTopUpConfig, type TopUpOrder, type TopUpPaymentSummary, type TopUpQuote } from '#shared/utils/topUpCheckout'

const props = defineProps<{ widgets: any[] }>()
const { winter } = useSpecialEvent()
const route = useRoute()
const { token, viewer, wallet, load, clearSession } = useViewer()
const { rest } = useApi()
const { methods } = useCheckoutMethods()
const topUp = shallowRef<{ order: TopUpOrder; quote?: TopUpQuote; amount?: number } | null>(null)
const topUpOpen = ref(false)
const steamPaymentPreview = computed<TopUpPaymentSummary | undefined>(() => {
  const payment = topUp.value
  if (payment?.order.kind !== 'steam' || payment.amount === undefined) return
  const balance = wallet.value?.frozen ? 0 : wallet.value?.available ?? 0
  const providers = topUpProvidersForAmount(methods.value.STEAM_TOP_UP ?? [], payment.amount, balance)
  if (providers.length) return { amount: payment.amount, providers, balance, protectedBalance: !!wallet.value?.protectedBalance }
})
const preparing = ref(false)
const checkoutError = ref('')
const promoCode = ref('')
const promoOpen = ref(false)
const checkout = shallowRef<QuickDealCheckout | null>(null)
const checkoutOpen = ref(false)
const checkoutPrice = ref(0)

const COVERS = '/images/top-up-services/covers/v2'
const STAR = '/images/top-up-services/icons/stars-32@3x.png'
const TG_MODES = [
  { id: 'stars', name: 'Звёзды', icon: STAR },
  { id: 'premium', name: 'Премиум', icon: '/images/top-up-services/icons/telegram-premium-32@3x.png' },
] as const

const active = ref<any>(props.widgets[0])
const isSteam = computed(() => active.value.type === 'STEAM_TOP_UP')
const isTg = computed(() => active.value.type === 'TELEGRAM_STARS')

/* ----- steam ----- */
const login = ref('')
const amountStr = ref('1000')
const currency = ref<SteamCurrency>('RUB')
const currencies = [
  { code: 'USD', icon: 'currency-usd', sign: '$' },
  { code: 'KZT', icon: 'currency-kzt', sign: '₸' },
  { code: 'RUB', icon: 'currency-rub', sign: '₽' },
] as const
const sign = computed(() => currencies.find((c) => c.code === currency.value)!.sign)
const { data: steamConfig, execute: loadSteamConfig } = useAsyncData('quick-deal-steam-config',
  () => $fetch<SteamTopUpConfig>('/api/quick-deal/steam-config').catch(() => null),
  { lazy: true, immediate: props.widgets.some(widget => widget.type === 'STEAM_TOP_UP'), default: () => null })
watch(() => props.widgets.some(widget => widget.type === 'STEAM_TOP_UP'), (hasSteam) => {
  if (hasSteam && !steamConfig.value) void loadSteamConfig()
})
const amount = computed(() => Number(amountStr.value.replace(',', '.')) || 0)
const amountFmt = computed(() => {
  const [whole, fraction] = amountStr.value.split(',')
  return whole ? formatNumber(Number(whole)) + (fraction === undefined ? '' : ',' + fraction) : ''
})
function chooseCurrency(next: SteamCurrency) {
  const rate = steamConfig.value?.rates[next]
  if (!rate || currency.value === next) return
  currency.value = next
  amountStr.value = String(Math.round(1000 * rate))
}
function onAmount(e: Event) {
  const el = e.target as HTMLInputElement
  const [whole, ...decimals] = el.value.replace(/[^\d,.]/g, '').split(/[,.]/)
  amountStr.value = whole!.replace(/^0+(?=\d)/, '').slice(0, 7)
  if (currency.value === 'USD' && decimals.length) amountStr.value = (amountStr.value || '0') + ',' + decimals.join('').slice(0, 2)
  el.value = amountFmt.value
}
const feePercent = computed(() => promoCode.value ? 0 : 5)

/* ----- telegram ----- */
const tgMode = ref<'stars' | 'premium'>('stars')
const tgUser = ref('')
const tgErrorId = useId()
const rejectedTgUser = ref('')
const tgUserError = computed(() => {
  if (!tgUser.value) return ''
  if (tgUser.value.length < TELEGRAM_USERNAME_MIN_LENGTH) return 'Введите минимум 6 символов без @'
  return rejectedTgUser.value.toLowerCase() === tgUser.value.toLowerCase() ? 'Проверьте имя пользователя Telegram' : ''
})
const starsStr = ref('100')
function onTgUser(e: Event) {
  const el = e.target as HTMLInputElement
  tgUser.value = el.value.replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 32)
  el.value = '@' + tgUser.value
  checkoutError.value = ''
}
function onStars(e: Event) {
  const el = e.target as HTMLInputElement
  starsStr.value = el.value.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 6)
  el.value = starsStr.value
}
const { data: fragment } = useAsyncData('fragment-config', () => rest<any>('fragment/config').then((r) => r?.data ?? null).catch(() => null), { default: () => null })
const stars = computed(() => parseInt(starsStr.value || '0', 10) || 0)
const starRate = computed(() => String(fragment.value?.pricePerStar ?? 0).replace('.', ','))
const premiumItems = computed<Array<{ months: number; rubPrice: number }>>(() => fragment.value?.premium?.items ?? [])
const premiumEnabled = computed(() => !!fragment.value?.premium?.enabled && premiumItems.value.length > 0)
const monthsLabel = (m: number) => `${m} ${plural(m, 'месяц', 'месяца', 'месяцев')}`
const premiumOptions = computed(() => premiumItems.value.map((i) => monthsLabel(i.months)))
const premiumSel = ref('')
const premiumItem = computed(() => premiumItems.value.find((i) => monthsLabel(i.months) === premiumSel.value) || premiumItems.value[0] || null)
watch(premiumOptions, (o) => { if (!o.includes(premiumSel.value)) premiumSel.value = o[0] || '' }, { immediate: true })

/* ----- regular offers ----- */
const selected = reactive<Record<string, string>>({})
const obtain = reactive<Record<string, string>>({})
const attrs = computed<Array<{ key: string; label: string }>>(() => {
  const a = (active.value.attributes || []).slice().sort((x: any, y: any) => (x.priority ?? 0) - (y.priority ?? 0))
  if (a.length) return a
  const keys = new Set<string>()
  for (const it of active.value.items || []) for (const k of Object.keys(it.attributes || {})) keys.add(k)
  return [...keys].map((k) => ({ key: k, label: k }))
})
/** Values of `key` that are still reachable given the attributes chosen before it. */
function valuesFor(key: string) {
  const idx = attrs.value.findIndex((a) => a.key === key)
  const before = attrs.value.slice(0, Math.max(0, idx))
  const vals: string[] = []
  const seen = new Set<string>()
  for (const it of active.value.items || []) {
    const v = it.attributes?.[key]
    if (v == null || !before.every((a) => !selected[a.key] || String(it.attributes?.[a.key]) === selected[a.key])) continue
    const s = String(v)
    if (!seen.has(s)) { seen.add(s); vals.push(s) }
  }
  return vals // the API already returns offers in display order (default option first)
}
function normalize() {
  for (const a of attrs.value) {
    const vs = valuesFor(a.key)
    if (!vs.includes(selected[a.key] || '')) selected[a.key] = vs[0] || ''
  }
}
function pick(key: string, v: string) { selected[key] = v; normalize() }
function resetSelection() {
  for (const k of Object.keys(selected)) delete selected[k]
  for (const k of Object.keys(obtain)) delete obtain[k]
  normalize()
}
watch(active, resetSelection, { immediate: true })
const matched = computed(() => {
  const list = active.value.items || []
  return list.find((it: any) => attrs.value.every((a) => !selected[a.key] || String(it.attributes?.[a.key]) === selected[a.key])) || list[0] || null
})
const checkoutFields = computed<QuickDealField[]>(() => {
  const fields = matched.value?.obtainingFields?.length ? matched.value.obtainingFields : active.value.obtainingFields ?? []
  return fields.flatMap((field: { key?: string; label?: string; name?: string; title?: string; fieldId?: string; id?: string; code?: string; required?: boolean }) => {
    const key = field.key ?? field.fieldId ?? field.code ?? field.id
    const fieldId = field.fieldId ?? field.id
    if (!key || !(matched.value?.isAutomated ? field.code : fieldId)) return []
    return [{ key, label: field.label ?? field.name ?? field.title ?? key, fieldId, code: field.code, required: field.required !== false }]
  })
})
const inlineFields = computed(() => active.value.obtainingFieldsPlacement === 'MODAL' ? [] : checkoutFields.value)

/* ----- price ----- */
const automated = computed(() => (active.value.items?.length ? active.value.items.some((i: any) => i.isAutomated) : true))
const official = computed(() => (active.value.items?.length ? active.value.items.some((i: any) => i.isOfficial) : true))
const price = computed(() => {
  if (isSteam.value) {
    const rate = steamConfig.value?.rates[currency.value]
    return rate && amount.value ? steamTopUpPrice(amount.value, rate, promoCode.value) : 0
  }
  if (isTg.value) return tgMode.value === 'premium' ? premiumItem.value?.rubPrice ?? 0 : Number((stars.value * (fragment.value?.pricePerStar ?? 0)).toFixed(2))
  return matched.value?.price || 0
})
const canBuy = computed(() => {
  if (isSteam.value) {
    const config = steamConfig.value
    const base = Math.round(price.value / (promoCode.value ? 1 : 1.05))
    return !!config?.available && !!login.value && base >= config.limits.min && base <= config.limits.max
  }
  if (isTg.value) {
    if (!validTelegramUsername(tgUser.value) || tgUserError.value) return false
    if (tgMode.value === 'premium') return !!premiumItem.value
    return stars.value >= (fragment.value?.minStars ?? 1) && stars.value <= (fragment.value?.maxStars ?? 1e6)
  }
  return !!matched.value
})

/* ----- visuals ----- */
function tabIcon(w: any) {
  if (w.type === 'TELEGRAM_STARS') return '/images/top-up-services/icons/telegram-32@3x.png'
  return w.iconUrl ? imgSize(w.iconUrl, 96, 96) : '/images/top-up-services/icons/steam-32@3x.png'
}
const cover = computed(() => {
  if (isSteam.value) return `${COVERS}/steam.webp`
  if (isTg.value) return tgMode.value === 'premium' && premiumItem.value ? `${COVERS}/premium-${premiumItem.value.months}-months.webp` : `${COVERS}/stars.webp`
  return imgSize(matched.value?.attachmentUrl || active.value.iconUrl || '', 444, 592)
})

function select(w: any) { active.value = w; checkoutError.value = '' }
async function buy() {
  if (!canBuy.value || preparing.value || topUpOpen.value || checkoutOpen.value) return
  const widget = active.value
  if (!token.value || (!viewer.value && !await load())) {
    await navigateTo({ path: '/login', query: { returnUrl: route.fullPath } })
    return
  }
  if (widget !== active.value || !canBuy.value || preparing.value || topUpOpen.value || checkoutOpen.value) return
  checkoutError.value = ''
  if (isTg.value) {
    await prepareTelegram()
    return
  }
  if (isSteam.value) {
    topUp.value = {
      order: { kind: 'steam', account: login.value, amount: amount.value, currency: currency.value, promoCode: promoCode.value || undefined },
      amount: price.value,
    }
    topUpOpen.value = true
    return
  }
  const it = matched.value
  if (!it?.itemId) return
  checkout.value = { itemId: it.itemId, automated: !!it.isAutomated, fields: checkoutFields.value, values: { ...obtain } }
  checkoutPrice.value = it.price
  checkoutOpen.value = true
}

async function prepareTelegram() {
  const widget = active.value
  const username = tgUser.value
  const mode = tgMode.value
  const order: TopUpOrder = mode === 'premium'
    ? { kind: 'premium', username, months: premiumItem.value!.months }
    : { kind: 'stars', username, starsAmount: stars.value }
  const unchanged = () => widget === active.value && username === tgUser.value && mode === tgMode.value &&
    (order.kind === 'premium' ? order.months === premiumItem.value?.months : order.starsAmount === stars.value)
  preparing.value = true
  try {
    const quote = await $fetch<TopUpQuote>('/api/quick-deal/top-up', { method: 'POST', body: { action: 'prepare', order }, retry: 0 })
    if (!unchanged()) return
    topUp.value = { order, quote }
    topUpOpen.value = true
  } catch (cause) {
    const response = cause as { statusCode?: number; data?: { message?: string; data?: { field?: string } } }
    if (response.statusCode === 401) {
      clearSession()
      await navigateTo({ path: '/login', query: { returnUrl: route.fullPath } })
    } else if (response.statusCode === 422 && response.data?.data?.field === 'username' && username === tgUser.value) {
      rejectedTgUser.value = username
    } else if (unchanged()) {
      checkoutError.value = response.data?.message || 'Не удалось подготовить оплату. Попробуйте ещё раз.'
    }
  } finally {
    preparing.value = false
  }
}
</script>

<style scoped>
/* own layer above the sections that follow, so open dropdowns are never covered */
.qd { position: relative; z-index: 5; display: flex; flex-direction: column; gap: 12px; }

/* switcher */
.qd-tabs { display: flex; padding: 2px; border-radius: 999px; background: var(--bg-tertiary); }
.qd-tab { flex: 1 1 0; display: flex; align-items: center; justify-content: center; padding: 6px; border-radius: 999px; opacity: .5; transform: translateZ(0); transition: opacity .4s var(--ease-out), background-color .4s var(--ease-out), transform .4s var(--ease-out); }
.qd-tab:hover { opacity: 1; }
.qd-tab:active { transform: scale(.94); }
.qd-tab.on { opacity: 1; background: var(--qd-tab-active); }
.qd-tab-img { width: 28px; height: 28px; object-fit: contain; }

/* card + form */
.qd-card { flex: 1; min-width: 0; }
.qd-form { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 12px 0; }
.qd-tab:has(.event-new-badge) { position: relative; }
.event-new-badge { position: absolute; top: 0; right: 0; border-radius: 4px; padding: 1px 3px; background: var(--winter-accent); color: var(--bg-primary); font-size: 8px; line-height: 1.1; }
.qd-cover { display: none; position: relative; flex-shrink: 0; width: 96px; aspect-ratio: 296 / 222; border-radius: 10px; overflow: hidden; }
.qd-body { display: contents; }
.qd-top { grid-column: 2; grid-row: 1; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.qd-head { display: flex; flex-direction: column; gap: 8px; }
.qd-head-l { display: flex; align-items: center; gap: 8px; min-width: 0; }
.qd-title { font-size: 18px; line-height: 20px; font-weight: 700; }
.qd-fee { display: inline-flex; align-items: center; justify-content: center; height: 20px; min-width: 38px; padding: 0 6px; border-radius: 999px; background: linear-gradient(to right, var(--btn), #19B4F0); color: #fff; font-family: Unbounded, Inter, sans-serif; font-size: 12px; font-weight: 600; }
.qd-note { display: flex; align-items: center; gap: 4px; color: var(--text-secondary); font-size: 14px; line-height: 20px; white-space: nowrap; }
.qd-note img { width: 16px; height: 16px; }
.qd-promo { display: inline-flex; align-items: center; color: var(--brand); font-size: 14px; line-height: 20px; font-weight: 500; white-space: nowrap; transition: color .2s var(--ease-out); }
.qd-promo:hover { color: var(--brand-hover); }
.qd-promo.applied { color: var(--text-secondary); }
.qd-promo.applied:hover { color: var(--text-primary); }
.qd-promo :deep(svg) { width: 20px; height: 20px; }

.qd-badges { display: flex; flex-wrap: wrap; align-self: flex-start; align-items: center; gap: 4px; }
.qd-badge { display: inline-flex; align-items: center; gap: 2px; height: 20px; padding: 2px 6px 2px 4px; border-radius: 6px; font-size: 10px; line-height: 1; font-weight: 500; white-space: nowrap; }
.qd-badge :deep(svg) { width: 14px; height: 14px; }
.qd-badge-auto { background: var(--violet-bg); color: var(--violet-text); }
.qd-badge-official { background: var(--official-bg); color: var(--official-text); }

.qd-seg { grid-column: 1 / -1; display: flex; width: 100%; padding: 2px; border-radius: 10px; background: var(--bg-tertiary-hover); }
.qd-seg-btn { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 12px; border-radius: 8px; font-size: 14px; line-height: 20px; font-weight: 500; color: var(--text-primary); transition: background-color .2s var(--ease-out); }
.qd-seg-btn img { width: 20px; height: 20px; opacity: .5; transition: opacity .2s var(--ease-out); }
.qd-seg-btn:hover img, .qd-seg-btn.on img { opacity: 1; }
.qd-seg-btn.on { background: var(--bg-primary); }

.qd-content { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.qd-inputs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.qd-inputs > :last-child:nth-child(odd) { grid-column: span 2; }
.qd-inputs .qd-invalid { box-shadow: inset 0 0 0 2px var(--red); }
.qd-field-error { margin: 4px 0 0; color: var(--red); font-size: 13px; line-height: 18px; }
.qd-pr { padding-right: 44px; }
.qd-fi-ico { position: absolute; top: 18px; right: 12px; color: var(--gray-3); cursor: help; }
.qd-cur { position: absolute; right: 0; bottom: 100%; margin-bottom: 14px; display: flex; align-items: center; gap: 8px; }
.qd-cur-btn { width: 24px; height: 24px; border-radius: 50%; background: var(--bg-tertiary); color: var(--text-primary); transition: background-color .15s var(--ease-default), color .15s var(--ease-default); }
.qd-cur-btn :deep(svg) { fill: currentColor; pointer-events: none; }
.qd-cur-btn:hover { background: var(--bg-tertiary-hover); }
.qd-cur-btn.on { background: var(--btn); color: #fff; }
.qd-ghost-ph { color: var(--text-placeholder); font-weight: 400; }
.qd-star { width: 16px; height: 16px; margin-left: 4px; margin-bottom: 2px; }

.qd-info { display: flex; justify-content: space-between; gap: 8px; }
.qd-info-r { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; }
.qd-info-end { justify-content: flex-end; }

.qd-submit { display: flex; align-items: center; width: 100%; }
.qd-submit-in { position: relative; display: flex; flex-direction: column; width: 100%; }
.qd-pay { display: flex; align-items: center; justify-content: center; width: 100%; height: 40px; padding: 2px 20px; border-radius: 10px; background: var(--btn); color: #fff; font-size: 16px; line-height: 24px; font-weight: 700; text-align: center; white-space: nowrap; box-shadow: inset 0 -2px 0 0 var(--btn-shadow); user-select: none; transition: color .2s var(--ease-out), background-color .2s var(--ease-out), box-shadow .2s var(--ease-out), filter .2s var(--ease-out), transform .1s var(--ease-out); }
.qd-pay:hover { background: var(--btn-hover); }
.qd-pay.steam { background: linear-gradient(to right, var(--btn), var(--btn-hover) 50%, var(--cyan-end)); }
.qd-pay.tg { background: linear-gradient(to right, #FF8400, #FFB01F 50%, #FFCE44); box-shadow: inset 0 -2px 0 0 #C96A00; }
.qd-pay.steam:hover, .qd-pay.tg:hover { filter: brightness(1.08); }
.qd-pay:not(:disabled):active { transform: translateY(2px); box-shadow: none; }
.qd-pay:disabled { background: var(--btn-disabled); color: var(--btn-disabled-text); box-shadow: none; cursor: not-allowed; filter: none; }
.qd-pay.steam:disabled { background: linear-gradient(to right, var(--btn-disabled), var(--btn-disabled) 50%, var(--cyan-disabled)); }
/* our own Telegram colours: disabled = the same gradient, faded, so it works in both themes */
.qd-pay.tg:disabled { background: linear-gradient(to right, #FF8400, #FFB01F 50%, #FFCE44); color: #fff; opacity: .45; }

@media (min-width: 720px) {
  .qd { gap: 20px; }
  .qd-tabs { padding: 4px; }
  .qd-tab { padding: 10px 4px; }
  .qd-tab-img { width: 32px; height: 32px; }
  .qd-form { gap: 20px; }
  .qd-cover { display: block; width: 200px; border-radius: 20px; }
  .qd-title { font-size: 24px; line-height: 32px; }
  .qd-fee { height: 24px; padding: 0 8px; font-size: 14px; }
  .qd-note { gap: 6px; font-size: 16px; line-height: 24px; }
  .qd-note img { width: 20px; height: 20px; }
  .qd-promo { font-size: 16px; line-height: 24px; }
  .qd-promo :deep(svg) { width: 24px; height: 24px; }
  .qd-badge { height: auto; padding: 4px 8px 4px 6px; border-radius: 8px; font-size: 12px; line-height: 18px; }
  .qd-badge :deep(svg) { width: 18px; height: 18px; }
  .qd-seg { border-radius: 12px; }
  .qd-seg-btn { gap: 8px; padding: 8px 12px; border-radius: 10px; font-size: 16px; line-height: 24px; }
  .qd-seg-btn img { width: 24px; height: 24px; }
  .qd-content { gap: 20px; }
  .qd-inputs { gap: 12px; }
  .qd-pr { padding-right: 56px; }
  .qd-fi-ico { top: 26px; right: 20px; }
  .qd-cur { top: 26px; right: 20px; bottom: auto; margin-bottom: 0; gap: 12px; }
  .qd-cur-btn { background: var(--bg-primary); }
  .qd-cur-btn:hover { background: var(--qd-tab-active); }
  .qd-star { width: 20px; height: 20px; margin-left: 6px; }
  .qd-pay { height: 52px; padding: 8px 20px; font-size: 18px; line-height: 28px; }
}

@media (min-width: 1024px) {
  .qd { flex-direction: row; gap: 12px; }
  .qd-tabs { flex-direction: column; flex-shrink: 0; background: var(--qd-surface); box-shadow: 0 0 0 1px var(--qd-ring); }
  .qd-tab { width: 50px; padding: 9px; }
  .qd-card { padding: 20px 24px 20px 20px; border-radius: 32px; background: var(--qd-surface); box-shadow: 0 0 0 1px var(--qd-ring); }
  .qd-form { display: flex; align-items: flex-start; gap: 20px; }
  .qd-cover { width: 231px; }
  .qd-body { display: flex; flex-direction: column; gap: 16px; width: 100%; min-width: 0; }
  .qd-head { flex-direction: row; align-items: center; justify-content: space-between; }
  .qd-content { flex-direction: row; flex-wrap: wrap; justify-content: flex-end; gap: 0 12px; }
  .qd-inputs { width: 100%; }
  .qd-badges { gap: 6px; }
  .qd-info, .qd-submit { margin-top: 20px; width: calc((100% - 12px) / 2); }
}

@media (min-width: 1440px) {
  .qd-card { padding-right: 40px; }
  .qd-form { align-items: center; gap: 24px; }
  .qd-cover { width: 296px; }
  .qd-seg { width: fit-content; margin-left: 4px; }
  .qd-seg-btn { flex: none; width: 148px; }
  .qd-content { column-gap: 24px; }
  .qd-inputs { width: calc(100% - 320px - 24px); grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
  .qd-inputs > :last-child:nth-child(odd) { grid-column: auto; }
  .qd-submit { order: 2; width: 320px; margin-top: 0; max-height: 76px; min-height: 76px; }
  .qd-info { order: 3; width: 100%; }
  .qd-info-r { width: auto; margin-left: auto; }
}

/* breakpoint visibility helpers */
@media (max-width: 1023.98px) { .only-lg, .only-xl, .from-lg { display: none !important; } }
@media (min-width: 1024px) and (max-width: 1439.98px) { .only-xl, .below-lg, .not-lg { display: none !important; } }
@media (min-width: 1440px) { .only-lg, .below-lg, .below-xl { display: none !important; } }
</style>
