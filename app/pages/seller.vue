<template>
  <div class="seller-page" @click.capture="interceptSale">
    <section class="seller-hero" aria-labelledby="seller-hero-title">
      <div class="seller-hero-gradient" aria-hidden="true" />
      <picture class="seller-hero-art" aria-hidden="true">
        <source media="(min-width: 1440px)" srcset="/images/seller/hero.webp" />
        <source media="(min-width: 1024px)" srcset="/images/seller/hero-1024.webp" />
        <source media="(min-width: 720px)" srcset="/images/seller/hero-720.webp" />
        <img src="/images/seller/hero-360.webp" alt="" width="2160" height="504" fetchpriority="high" decoding="async" />
      </picture>
      <div class="container seller-hero-content">
        <div class="seller-hero-heading">
          <h1 id="seller-hero-title">Зарабатывай на любимых играх и приложениях</h1>
          <p>Монетизируй игровые предметы, аккаунты, донат<br class="seller-tablet-break" /> и цифровые товары в одном месте</p>
        </div>
        <NuxtLink :to="sellUrl" class="btn btn-primary seller-button seller-hero-button">Начать продажу</NuxtLink>
      </div>
    </section>

    <SellerCatalog variant="games" />
    <SellerCalculator :sell-url="sellUrl" />
    <SellerCatalog variant="categories" />

    <section class="seller-security seller-section" aria-labelledby="seller-security-title">
      <div class="seller-wide">
        <div class="seller-security-card">
          <div class="seller-security-glow" aria-hidden="true" />
          <div class="seller-security-pattern" aria-hidden="true" />
          <div class="seller-security-heading">
            <div class="seller-heading">
              <h2 id="seller-security-title">Ваши продажи под защитой</h2>
              <p>Мы обеспечиваем безопасность каждой сделки от оплаты до получения товара</p>
            </div>
            <a href="https://telegram.me/playerok_merchants" target="_blank" rel="noopener noreferrer" class="btn btn-primary seller-button seller-channel">
              <img src="/images/seller/telegram.svg" width="32" height="32" alt="" loading="lazy" decoding="async" />
              Канал для продавцов
            </a>
          </div>
          <ul class="seller-security-list">
            <li v-for="protection in protections" :key="protection.title">
              <span class="seller-protection-icon"><img :src="`/images/seller/${protection.icon}.svg`" width="24" height="24" alt="" loading="lazy" decoding="async" /></span>
              <div>
                <h3>{{ protection.title }}</h3>
                <p>{{ protection.text }}</p>
              </div>
            </li>
          </ul>
        </div>
        <picture class="seller-security-art" aria-hidden="true">
          <source media="(min-width: 1440px)" srcset="/images/seller/security-1920.webp" />
          <source media="(min-width: 1024px)" srcset="/images/seller/security-1024.webp" />
          <source media="(min-width: 720px)" srcset="/images/seller/security-720.webp" />
          <img src="/images/seller/security-360.webp" alt="" width="1080" height="552" loading="lazy" decoding="async" />
        </picture>
      </div>
    </section>

    <section ref="stepsSection" class="seller-steps seller-section" aria-labelledby="seller-steps-title">
      <div class="container seller-steps-content">
        <div class="seller-heading seller-heading-center">
          <h2 id="seller-steps-title">Начните продавать сегодня</h2>
          <p>Мы сделали процесс максимально простым, чтобы вы могли быстро получать доход</p>
        </div>
        <ol class="seller-step-list">
          <li v-for="step in steps" :key="step.title" class="seller-step">
            <span class="seller-step-marker" :class="{ 'seller-step-marker-auto': step.marker === 'relist' }">
              <img v-if="step.marker === 'relist'" src="/images/seller/infinity.png" width="20" height="20" alt="" loading="lazy" decoding="async" />
              <template v-else>{{ step.marker }}</template>
            </span>
            <div class="seller-step-info">
              <h3>{{ step.title }}</h3>
              <p>{{ step.text }}</p>
              <span v-if="step.marker === 'relist'" class="seller-new">НОВОЕ</span>
              <ul v-if="step.marker === 5" class="seller-payouts" aria-label="Способы вывода">
                <li v-for="method in payoutMethods" :key="method.id">
                  <img :src="method.src" :alt="method.name" :title="method.name" width="24" height="24" loading="lazy" decoding="async" />
                </li>
              </ul>
            </div>
          </li>
        </ol>
        <div class="seller-steps-actions">
          <NuxtLink :to="sellUrl" class="btn btn-primary seller-button">Начать продажу</NuxtLink>
          <a href="https://playerok.com/terms-of-sale" class="seller-terms">Условия продажи</a>
        </div>
      </div>
    </section>

    <SellerTestimonials />

    <section class="seller-final seller-section" aria-labelledby="seller-final-title">
      <div class="seller-wide">
        <div class="seller-final-card">
          <div class="seller-final-glow" aria-hidden="true" />
          <picture class="seller-final-art" aria-hidden="true">
            <source media="(min-width: 1440px)" srcset="/images/seller/cta-1920.webp" />
            <source media="(min-width: 1024px)" srcset="/images/seller/cta-1024.webp" />
            <source media="(min-width: 720px)" srcset="/images/seller/cta-720.webp" />
            <img src="/images/seller/cta-360.webp" alt="" width="2160" height="696" loading="lazy" decoding="async" />
          </picture>
          <div class="seller-final-content">
            <div class="seller-heading">
              <h2 id="seller-final-title">Ваш заработок<br class="seller-mobile-break" /> начинается здесь</h2>
              <p>Присоединяйтесь к тысячам<br class="seller-mobile-break" /> продавцов на Playerok</p>
            </div>
            <NuxtLink :to="sellUrl" class="btn btn-primary seller-button">Начать продажу</NuxtLink>
          </div>
        </div>
      </div>
    </section>
    <SellerConditionsModal :open="termsOpen" title="Условия продажи" :conditions="sellerTerms" @close="termsOpen = false" @accept="acceptSaleTerms" />
    <AppModal :open="accessOpen" :title="accessTitle" @close="accessOpen = false">
      <p v-if="accessTitle === 'Недопустимый домен почты'">С этой почтой нельзя стать продавцом. Используйте адрес с другим доменом, например @gmail.com или @mail.ru.</p>
      <p v-else-if="accessTitle === 'Подтвердите номер телефона'">Подтвердите номер телефона, чтобы начать продажу.</p>
      <template #footer>
        <a v-if="accessTitle === 'Подтвердите номер телефона'" :href="`https://playerok.com${saleDestination}`" class="btn btn-primary">Продолжить на Playerok</a>
        <button v-else-if="accessFailed" type="button" class="btn btn-primary" @click="retryAccess">Повторить</button>
        <button v-else type="button" class="btn btn-primary" @click="accessOpen = false">Понятно</button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import SellerConditionsModal from '~/components/SellerConditionsModal.vue'
import { sellerTerms } from '~/composables/useSellerAccess'
useSeoMeta({
  title: 'Маркетплейс игровых товаров и услуг - Playerok',
  description: 'Продавайте игровые предметы, аккаунты, донат и цифровые товары на Playerok. Рассчитайте доход с продаж и узнайте условия сделок.',
})
useHead({ titleTemplate: '%s' })

const sellUrl = '/sell'
const { viewer } = useViewer()
const sellerAccess = useSellerAccess()
const termsOpen = ref(false)
const accessOpen = ref(false)
const accessFailed = ref(false)
const accessTitle = ref('')
const saleDestination = ref(sellUrl)
const currentAccess = computed(() => sellerAccess.current.value?.id === viewer.value?.id ? sellerAccess.current.value : null)

async function preloadAccess(refresh = false) {
  if (!viewer.value) return
  const id = viewer.value.id
  accessFailed.value = false
  try {
    await sellerAccess.check(id, refresh)
  } catch {
    if (viewer.value?.id !== id) return
    accessFailed.value = true
    if (accessOpen.value) accessTitle.value = 'Не удалось проверить возможность продажи'
  }
}

function showAccess(title: string) {
  accessTitle.value = title
  accessOpen.value = true
}

async function retryAccess() {
  accessOpen.value = false
  await preloadAccess(true)
  if (accessFailed.value) showAccess('Не удалось проверить возможность продажи')
}

function openSale() {
  const reason = currentAccess.value?.publishBlockReasons
  if (reason?.includes('PHONE_NOT_VERIFIED')) showAccess('Подтвердите номер телефона')
  else if (reason?.length) showAccess('Продажа недоступна для этого аккаунта')
  else void navigateTo(saleDestination.value)
}

function interceptSale(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !viewer.value) return
  const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]')
  if (!anchor || anchor.origin !== location.origin || anchor.pathname !== sellUrl) return
  event.preventDefault()
  event.stopPropagation()
  saleDestination.value = anchor.pathname + anchor.search
  const reasons = currentAccess.value?.publishBlockReasons
  if (!reasons) {
    if (accessFailed.value) showAccess('Не удалось проверить возможность продажи')
    else void navigateTo(saleDestination.value)
    return
  }
  if (reasons.includes('EMAIL_DOMAIN_NOT_WHITELISTED')) return showAccess('Недопустимый домен почты')
  if (reasons.every(reason => reason === 'PHONE_NOT_VERIFIED') && sellerAccess.needsTerms(viewer.value)) {
    termsOpen.value = true
    return
  }
  openSale()
}

function acceptSaleTerms() {
  if (!viewer.value) return
  sellerAccess.acceptTerms(viewer.value.id)
  termsOpen.value = false
  openSale()
}

const refreshAccess = () => void preloadAccess(true)
onMounted(() => {
  watch(() => viewer.value?.id, () => void preloadAccess(), { immediate: true })
  window.addEventListener('focus', refreshAccess)
})
onBeforeUnmount(() => window.removeEventListener('focus', refreshAccess))
const protections = [
  { icon: 'lock', title: 'Данные товара зашифрованы', text: 'Товар становится доступен покупателю только после оплаты' },
  { icon: 'arbitration', title: 'Честный арбитраж', text: 'Споры разбираются в течение 24 часов по фактам переписки' },
  { icon: 'cash', title: 'Доход с каждой продажи', text: 'Если вы выполнили заказ, то гарантированно получите оплату, даже если покупатель не отвечает' },
]
const steps = [
  { marker: 1, title: 'Создайте товар', text: 'Заполните информацию о товаре, добавьте описание, цену и характеристики' },
  { marker: 2, title: 'Выставите товар на продажу', text: 'Опубликуйте товар на маркетплейсе, чтобы он стал доступен покупателям' },
  { marker: 3, title: 'Передайте товар покупателю', text: 'После оформления заказа передайте товар вручную или с помощью автовыдачи' },
  { marker: 4, title: 'Получите оплату', text: 'После успешного завершения сделки средства поступят на ваш баланс' },
  { marker: 'relist', title: 'Автоперевыставление', text: 'После продажи товар снова появится в продаже, если функция автоперевыставления включена' },
  { marker: 5, title: 'Выводите средства', text: 'Выведите заработанные деньги удобным способом в любое время' },
]
const defaultPayouts = [
  { id: 'SBP', name: 'СБП' },
  { id: 'BANK_CARD_RU', name: 'Банковская карта' },
  { id: 'USDT', name: 'USDT (TRC20)' },
  { id: 'BANK_CARD', name: 'Иностранная карта' },
  { id: 'YMONEY', name: 'ЮMoney' },
]
const { theme } = useTheme()
const stepsSection = ref<HTMLElement>()
const { data: providers, execute: loadProviders } = useFetch<Array<{ id: string; name: string }>>('/api/seller/payout-methods', {
  server: false,
  immediate: false,
  retry: 0,
  timeout: 8500,
})
const payoutMethods = computed(() => {
  const icons: Record<string, string> = {
    SBP: '/images/icons/SBP.svg',
    BANK_CARD_RU: '/images/icons/card-ru.svg',
    USDT: '/images/seller/usdt.png',
    BANK_CARD: '/images/icons/card.png',
    YMONEY: '/images/seller/umoney.svg',
    QIWI: 'https://playerok.com/images/Icons/QIWI.svg',
    WEBMONEY: 'https://playerok.com/images/Icons/WebMoneyWMZ.png',
    MOBILE: `https://playerok.com/images/Icons/mobile-icon/${theme.value}-mobile-icon.png`,
  }
  const supported = providers.value?.filter(({ id }) => Object.hasOwn(icons, id))
  return (supported?.length ? supported : defaultPayouts).map(({ id, name }) => ({ id, name, src: icons[id] }))
})

let payoutObserver: IntersectionObserver | undefined
onMounted(() => {
  if (!stepsSection.value || !('IntersectionObserver' in window)) {
    void loadProviders()
    return
  }
  payoutObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    payoutObserver?.disconnect()
    void loadProviders()
  }, { rootMargin: '0px 0px 400px 0px' })
  payoutObserver.observe(stepsSection.value)
})
onBeforeUnmount(() => payoutObserver?.disconnect())
</script>

<style scoped>
.seller-page {
  --seller-subtext: #b5c3dc;
  --seller-heading-spacing: -.04em;
  background: var(--footer-bg);
}
.light .seller-page { --seller-subtext: #5f6b80; }
.seller-section { background: var(--bg-primary); }
.seller-wide { position: relative; width: 100%; max-width: 1560px; margin-inline: auto; }
.seller-heading { display: flex; flex-direction: column; gap: 8px; }
.seller-heading h2 { font-size: 24px; line-height: 32px; letter-spacing: var(--seller-heading-spacing); }
.seller-heading p { color: var(--seller-subtext); font-size: 14px; line-height: 20px; }
.seller-button {
  width: 100%;
  height: 40px;
  gap: 8px;
  box-shadow: inset 0 -2px 0 var(--btn-shadow);
  font-size: 16px;
  line-height: 24px;
}
.seller-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 4px;
  padding-bottom: 16px;
  color: #fff;
}
.seller-hero-gradient {
  --hero-middle: #0c3299;
  --hero-top: #1453ff;
  --hero-start: 0%;
  --hero-stop: 20%;
  position: absolute;
  inset: -56px 0 0;
  overflow: hidden;
  border-radius: 0 0 16px 16px;
  pointer-events: none;
  background: linear-gradient(to top, var(--bg-primary) var(--hero-start), var(--hero-middle) var(--hero-stop), var(--hero-top));
}
.light .seller-hero-gradient { --hero-middle: #1453ff; --hero-top: #0c3299; }
.seller-hero-gradient::after {
  position: absolute;
  bottom: -304px;
  left: 50%;
  width: 1024px;
  height: 360px;
  border-radius: 50%;
  background: var(--bg-primary);
  filter: blur(120px);
  transform: translateX(-50%);
  content: '';
}
.seller-hero-art {
  position: relative;
  display: block;
  width: 100%;
  height: 168px;
  overflow: hidden;
  pointer-events: none;
}
.seller-hero-art img,
.seller-security-art img,
.seller-final-art img {
  position: absolute;
  top: 0;
  left: 50%;
  height: 100%;
  max-width: none;
  transform: translateX(-50%);
}
.seller-hero-art img { width: 720px; }
.seller-hero-content { position: relative; display: flex; flex-direction: column; gap: 24px; }
.seller-hero-heading { display: flex; flex-direction: column; gap: 12px; }
.seller-hero-heading h1 { font-size: 32px; line-height: 40px; letter-spacing: var(--seller-heading-spacing); }
.seller-hero-heading p { font-size: 14px; line-height: 20px; }
.seller-tablet-break { display: none; }

.seller-security { overflow: hidden; padding-top: 24px; }
.seller-security-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 24px;
  overflow: hidden;
  padding: 180px 16px 32px;
  border-radius: 16px;
  background: #0f2860;
  color: #fff;
}
.seller-security-card .seller-heading p,
.seller-final .seller-heading p { color: #fff; }
.seller-security-glow,
.seller-security-pattern,
.seller-security-art,
.seller-final-glow,
.seller-final-art { position: absolute; pointer-events: none; }
.seller-security-glow {
  top: -199px;
  left: calc(50% - 145px);
  width: 458px;
  height: 458px;
  border-radius: 50%;
  background: #5286ff;
  filter: blur(155px);
  opacity: .9;
}
.seller-security-pattern {
  top: -73px;
  left: calc(50% - 153px);
  width: 340px;
  height: 343px;
  background: url('/images/seller/pattern-360.svg') center / 100% 100% no-repeat;
}
.seller-security-art { inset: -24px 0 auto; height: 184px; overflow: hidden; }
.seller-security-art img { width: 360px; }
.seller-security-heading { position: relative; display: flex; flex-direction: column; gap: 24px; }
.seller-security-list { position: relative; display: flex; flex-direction: column; gap: 24px; }
.seller-security-list li { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
.seller-protection-icon {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 50%;
  background: #5286ff;
  color: #fff;
}
.seller-security-list h3, .seller-step h3 { font-size: 16px; line-height: 24px; }
.seller-security-list p, .seller-step p { margin-top: 2px; font-size: 14px; line-height: 20px; }
.seller-security-list p { color: rgb(255 255 255 / 80%); }

.seller-steps { border-radius: 0 0 16px 16px; }
.seller-steps-content { display: flex; flex-direction: column; gap: 24px; padding-block: 32px; }
.seller-step-list { display: grid; gap: 20px; }
.seller-step { position: relative; display: flex; align-items: flex-start; gap: 12px; min-width: 0; }
.seller-step:not(:last-child)::before {
  position: absolute;
  z-index: 0;
  top: 28px;
  bottom: -20px;
  left: 13px;
  width: 2px;
  background: radial-gradient(circle, #2663f0 1px, transparent 1px) center top / 2px 6px repeat-y;
  opacity: .65;
  content: '';
}
.seller-step-marker {
  position: relative;
  display: grid;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  place-items: center;
  border: 1px solid var(--brand);
  border-radius: 50%;
  background: var(--official-bg);
  color: var(--seller-subtext);
  font-size: 12px;
  font-weight: 700;
}
.seller-step-marker-auto { border-color: transparent; background: #e7eeff; }
.seller-step p { color: var(--seller-subtext); text-wrap: balance; }
.seller-new {
  display: inline-flex;
  vertical-align: middle;
  margin-block: 7px;
  padding: 2px 6px;
  border-radius: 6px;
  background: #73d49a;
  color: #003b26;
  font-size: 12px;
  line-height: 16px;
}
.seller-payouts { display: flex; flex-wrap: wrap; gap: 8px; padding-block: 8px; }
.seller-payouts img { object-fit: contain; }
.seller-steps-actions { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.seller-terms { display: grid; height: 32px; place-items: center; color: var(--brand); }
.seller-terms:hover { color: var(--brand-hover); }

.seller-final { padding-bottom: 40px; }
.seller-final-card {
  position: relative;
  display: grid;
  height: 232px;
  place-items: center;
  overflow: hidden;
  padding: 32px 16px;
  border-radius: 16px;
  background: linear-gradient(100deg, #06194d, #0b1e48);
  color: #fff;
}
.seller-final-glow {
  top: -146px;
  left: 50%;
  width: 321px;
  height: 321px;
  border-radius: 50%;
  background: #5286ff;
  filter: blur(104px);
  opacity: .9;
  transform: translateX(-50%);
}
.seller-final-art { inset: 0; height: 100%; }
.seller-final-art img { width: 720px; }
.seller-final-content { position: relative; display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; text-align: center; }

@media (min-width: 720px) {
  .seller-heading { gap: 12px; }
  .seller-heading h2 { font-size: 32px; line-height: 40px; }
  .seller-heading p, .seller-hero-heading p { font-size: 16px; line-height: 24px; }
  .seller-button { height: 52px; font-size: 18px; line-height: 28px; }
  .seller-hero { margin-bottom: 6px; padding-top: 4px; padding-bottom: 32px; }
  .seller-hero-gradient { --hero-start: 4%; --hero-stop: 48%; top: -68px; border-radius: 0 0 24px 24px; }
  .seller-hero-gradient::after { bottom: -316px; width: 1400px; height: 400px; }
  .seller-hero-art { height: 160px; }
  .seller-hero-art img { width: 1024px; }
  .seller-hero-content { gap: 40px; }
  .seller-hero-heading { gap: 16px; max-width: 640px; }
  .seller-hero-heading h1 { font-size: 40px; line-height: 48px; }
  .seller-tablet-break { display: initial; }
  .seller-security { padding-top: 32px; }
  .seller-security-card { gap: 32px; padding-inline: 20px; border-radius: 24px; }
  .seller-security-heading { gap: 20px; }
  .seller-security-pattern {
    top: -240px;
    left: calc(50% - 268px);
    width: 524px;
    height: 528px;
    background-image: url('/images/seller/pattern-720.svg');
  }
  .seller-security-art { top: -32px; height: 200px; }
  .seller-security-art img { width: 720px; }
  .seller-security-list h3, .seller-step h3 { font-size: 18px; line-height: 28px; }
  .seller-security-list p, .seller-step p { font-size: 16px; line-height: 24px; }
  .seller-steps { border-radius: 0 0 24px 24px; }
  .seller-steps-content { gap: 32px; }
  .seller-step-list { gap: 24px; }
  .seller-step { gap: 16px; }
  .seller-step-marker { width: 32px; height: 32px; font-size: 14px; font-weight: 600; }
  .seller-step:not(:last-child)::before { top: 32px; bottom: -24px; left: 15px; }
  .seller-final-card { height: 256px; }
  .seller-final-art img { width: 1024px; }
  .seller-final-content { gap: 20px; width: auto; }
  .seller-final-content .btn { width: 320px; }
  .seller-final .seller-heading h2 { font-size: 36px; line-height: 44px; }
  .seller-mobile-break { display: none; }
}
@media (max-width: 719px) {
  .seller-step:nth-child(5) p { max-width: 270px; }
}
@media (min-width: 1024px) {
  .seller-page { background: var(--bg-primary); }
  .seller-wide { width: calc(100% - 40px); max-width: 1520px; }
  .seller-heading h2 { font-size: 36px; line-height: 44px; }
  .seller-heading-center { text-align: center; }
  .seller-hero { margin-bottom: 0; padding: 0 0 48px; }
  .seller-hero-gradient { --hero-start: 5%; --hero-stop: 43%; top: -116px; border-radius: 0; }
  .seller-hero-gradient::after { bottom: -350px; width: 1920px; height: 450px; }
  .seller-hero-art { position: absolute; inset: 0 0 auto; height: 554px; }
  .seller-hero-art img { width: 1400px; }
  .seller-hero-content { align-items: center; padding-top: 96px; text-align: center; }
  .seller-hero-heading h1 { font-size: 48px; line-height: 60px; }
  .seller-hero-button { width: 282px; }
  .seller-security, .seller-steps-content { padding-block: 48px; }
  .seller-security-card { padding: 52px 32px; border-radius: 32px; }
  .seller-security-glow { top: -145px; right: -140px; left: auto; width: 349px; height: 349px; filter: blur(113px); }
  .seller-security-pattern {
    top: -131px;
    right: -173px;
    left: auto;
    width: 442px;
    height: 441px;
    background-image: url('/images/seller/pattern-1024.svg');
    mix-blend-mode: soft-light;
    transform: rotate(-55.99deg);
  }
  .seller-security-art { top: -32px; height: 200px; }
  .seller-security-art img { width: 1024px; }
  .seller-channel { align-self: flex-start; width: auto; padding-inline: 16px 24px; }
  .seller-security-list { flex-direction: row; }
  .seller-security-list li { flex: 1; min-width: 0; }
  .seller-steps { border-radius: 0; }
  .seller-step-list { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 32px 16px; }
  .seller-step { flex-direction: column; align-items: center; gap: 16px; text-align: center; }
  .seller-step p { max-width: 400px; }
  .seller-step:not(:last-child)::before { display: none; }
  .seller-step:nth-child(3n + 1)::after {
    position: absolute;
    top: 15px;
    right: calc(-200% - 32px + 120px);
    left: 120px;
    height: 2px;
    background: radial-gradient(circle, #2663f0 1px, transparent 1px) left center / 6px 2px repeat-x;
    opacity: .65;
    content: '';
  }
  .seller-step-marker { z-index: 1; }
  .seller-payouts { justify-content: center; }
  .seller-steps-actions { flex-direction: row; justify-content: center; }
  .seller-steps-actions .btn { width: 280px; }
  .seller-terms { width: 200px; font-size: 18px; line-height: 28px; }
  .seller-final { padding-block: 48px 96px; }
  .seller-final-card { border-radius: 32px; }
  .seller-final-art img { width: 1360px; }
}
@media (min-width: 1440px) {
  .seller-hero-gradient { --hero-start: 1%; --hero-stop: 40%; }
  .seller-hero-gradient::after { width: 2440px; }
  .seller-hero-art { top: 16px; }
  .seller-hero-art img { width: 2440px; }
  .seller-security-card { padding-inline: 72px; }
  .seller-security-glow { top: -210px; right: 97px; width: 480px; height: 480px; filter: blur(155px); }
  .seller-security-pattern { top: -225px; right: -16px; width: 642px; height: 641px; background-image: url('/images/seller/pattern-1920.svg'); }
  .seller-security-art { top: -36px; height: 268px; }
  .seller-security-art img, .seller-final-art img { width: 1440px; }
}
</style>
