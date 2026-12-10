<script setup lang="ts">
import { plural } from '~/composables/useFormat'

const reviews = [
  {
    name: 'PRODAVEC', slug: 'PRODAVEC', rating: 5, count: 195493, registeredAt: '2022-06-01', full: true,
    paragraphs: [
      'PRODAVEC начал продавать на Playerok летом 2022 года. Как он вспоминает, маркетплейс тогда только набирал аудиторию. Пользователи искали новые способы покупать игровые товары, поэтому у магазина появилась возможность быстро расти вместе со спросом.',
      'Первые годы он много времени уделял ассортименту и пробовал разные подходы, пока не нашёл рабочий. Со временем он выстроил процессы, собрал команду и превратил магазин в основную работу.',
    ],
  },
  {
    name: 'Audin', slug: 'Audin', rating: 5, count: 172662, registeredAt: '2024-01-01', full: false,
    paragraphs: [
      'Audin занялся продажами в марте 2024 года. Он искал рынок, где новым магазинам было бы легче выделиться и со временем расширить работу. Процесс продажи показался ему понятным, поэтому он смог сосредоточиться на развитии магазина.',
      'По мере роста магазина Audin подключил помощников. Он отмечает, что работа на площадке дала ему опыт управления небольшой командой и помогла на практике разобраться в продажах.',
    ],
  },
  {
    name: 'DeadEss', slug: 'DeadEss', rating: 5, count: 131870, registeredAt: '2023-06-01', full: true,
    paragraphs: [
      'DeadEss пришёл на Playerok с опытом работы на других маркетплейсах. При выборе площадки для магазина он обратил внимание на помощь, которую получает и покупатель, и продавец. Он отмечает, что со временем площадка начала чаще учитывать обратную связь и добавлять возможности для работы с объявлениями.',
      'В повседневных продажах DeadEss ценит понятное подтверждение заказа и помощь поддержки в спорных ситуациях. Постепенно из отдельных сделок вырос магазин с постоянным оборотом, который он продолжает развивать.',
    ],
  },
  {
    name: 'StanicaShop', slug: 'StanicaShop', rating: 5, count: 95775, registeredAt: '2024-02-01', full: true,
    paragraphs: [
      'StanicaShop пришёл на маркетплейс по совету знакомого. Перед стартом он оценил, насколько активно покупатели оставляют отзывы у других магазинов. Когда появились собственные заказы, он заметил, что в сложных ситуациях поддержку легко найти и она быстро отвечает.',
      'Ему удобно, что переписка начинается после оплаты, а до неё покупатель видит параметры и описание товара. Ещё он выделяет возможность снять объявление с продажи и восстановить его, когда товар снова доступен.',
      'Со временем у магазина появились постоянные покупатели, а общение с другими продавцами помогло обмениваться опытом и расширять ассортимент.',
    ],
  },
  {
    name: 'The Chewbacca', slug: 'The-Chewbacca', rating: 5, count: 94891, registeredAt: '2024-11-01', full: true,
    paragraphs: [
      'До прихода на Playerok The Chewbacca пробовал развивать магазин на другой площадке. Там ему мешали сложные правила и трудности при общении с администрацией. На новом маркетплейсе он начал с пробных продаж, а спустя месяц полностью перенёс сюда свою работу.',
      'Сначала всем занимался сам продавец, а на закупки он выделил 500 долларов. Когда оборот вырос, к магазину присоединились другие люди. За два года он собрал команду из девяти человек.',
    ],
  },
  {
    name: 'Sen1a', slug: 'Sen1a', rating: 5, count: 69810, registeredAt: '2022-12-01', full: false,
    paragraphs: [
      'Sen1a заинтересовался перспективой роста магазина и тем, как на площадке можно продвигать объявления. В работе ему пригодилось автоматическое завершение заказа, если покупатель перестаёт отвечать и не подтверждает сделку.',
      'Отдельно он выделяет возможность заранее добавить инструкцию к товару. Когда клиент оплачивает заказ, нужные сведения появляются в чате, и продавцу не приходится каждый раз отправлять их вручную.',
      'Продажи стали существенным источником дохода. За время работы Sen1a смог купить дом в ипотеку.',
    ],
  },
  {
    name: 'BestReSeller', slug: 'BestReSeller', rating: 5, count: 64067, registeredAt: '2023-03-01', full: true,
    paragraphs: [
      'BestReSeller узнал о площадке из ролика на YouTube и начал осваивать продажи с нуля. Он учился оформлять фотографии, искать товары и описывать их так, чтобы покупателю было проще понять условия сделки. С опытом работа над магазином стала регулярной.',
      'Постепенно продажи заняли место основной работы. По словам BestReSeller, этот доход помог ему стать самостоятельнее и позволил уделять время другим проектам.',
    ],
  },
  {
    name: 'Brawllol', slug: 'Brawllol', rating: 5, count: 91678, registeredAt: '2022-07-01', full: false,
    paragraphs: [
      'Brawllol начал продавать вскоре после открытия маркетплейса. У него уже был свой магазин, и он решил сосредоточиться на Playerok, когда увидел, что инструменты продвижения дают новым объявлениям шанс привлечь покупателей даже в категориях с крупными продавцами.',
      'На старте ему помогали сотрудники поддержки, а позднее команда площадки пригласила его рассказать о своём опыте в Telegram. Работа над магазином дала ему опыт ведения бизнеса и автоматизации проектов.',
    ],
  },
]

type SellerReview = typeof reviews[number] & { avatar: string | null }

interface SellerProfile {
  username: string
  avatarURL: string | null
  rating: number
  testimonialCounter: number
  isBlocked: boolean
  createdAt: string
}

const { rest } = useApi()
const { link } = useProfile()
const section = ref<HTMLElement>()
const profiles = useState<{ items: SellerProfile[]; fetchedAt: number } | null>('seller-testimonial-profiles', () => null)
const pending = ref(!profiles.value)
const seed = useState('seller-testimonials-seed', () => Math.floor(Math.random() * 2 ** 32))
const shuffledReviews = reviews.slice()
let randomState = seed.value
for (let i = shuffledReviews.length - 1; i > 0; i--) {
  randomState += 0x6d2b79f5
  let value = Math.imul(randomState ^ (randomState >>> 15), 1 | randomState)
  value ^= value + Math.imul(value ^ (value >>> 7), 61 | value)
  const j = Math.floor(((value ^ (value >>> 14)) >>> 0) * (i + 1) / 2 ** 32)
  const next = shuffledReviews[j]!
  shuffledReviews[j] = shuffledReviews[i]!
  shuffledReviews[i] = next
}

const displayedReviews = computed<SellerReview[]>(() => {
  const byUsername = new Map(profiles.value?.items.map(profile => [profile.username.toLowerCase(), profile]))
  return shuffledReviews.flatMap((review) => {
    const profile = byUsername.get(review.name.toLowerCase())
    if (profile?.isBlocked) return []
    if (!profile) return [{ ...review, avatar: null }]
    return [{
      ...review,
      name: profile.username,
      avatar: profile.avatarURL,
      rating: profile.rating,
      count: profile.testimonialCounter,
      registeredAt: profile.createdAt,
    }]
  })
})

async function loadProfiles() {
  if (profiles.value && Date.now() - profiles.value.fetchedAt < 300_000) return
  try {
    const result = await rest<{ items?: SellerProfile[] }>(
      'seller-landing/sellers',
      { username: reviews.map(review => review.name) },
      { timeout: 15_000, retry: 0 },
    )
    profiles.value = { items: result?.items ?? [], fetchedAt: Date.now() }
  } catch {
    // The local review text and seed details are available if the profile service fails.
  } finally {
    pending.value = false
  }
}

const track = ref<HTMLElement>()
const hasPrevious = ref(false)
const hasNext = ref(true)
const selected = ref<SellerReview>()
const modalOpen = ref(false)
const modalClose = ref<HTMLButtonElement>()
const numberFormat = new Intl.NumberFormat('ru-RU')
const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
let lastTrigger: HTMLButtonElement | undefined
let observer: ResizeObserver | undefined
let profileObserver: IntersectionObserver | undefined

function profilePath(review: SellerReview) {
  return link(review.name)
}

function reviewCount(review: SellerReview) {
  return `${numberFormat.format(review.count)} ${plural(review.count, 'отзыв', 'отзыва', 'отзывов')}`
}

function registrationMonth(registeredAt: string) {
  const date = new Date(registeredAt)
  return Number.isNaN(date.getTime()) ? '' : `${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

function updateArrows() {
  if (!track.value) return
  const { scrollLeft, scrollWidth, clientWidth } = track.value
  hasPrevious.value = scrollLeft > 1
  hasNext.value = scrollLeft + clientWidth < scrollWidth - 1
}

function move(direction: number) {
  const carousel = track.value
  if (!carousel) return
  carousel.scrollBy({ left: direction * carousel.clientWidth })
}

function openReview(review: SellerReview, event: MouseEvent) {
  lastTrigger = event.currentTarget as HTMLButtonElement
  selected.value = review
  modalOpen.value = true
  nextTick(() => modalClose.value?.focus({ preventScroll: true }))
}

function closeReview() {
  modalOpen.value = false
  nextTick(() => lastTrigger?.focus({ preventScroll: true }))
}

onMounted(() => {
  if (track.value) {
    observer = new ResizeObserver(updateArrows)
    observer.observe(track.value)
  }
  updateArrows()
  if (!section.value) return
  if (!('IntersectionObserver' in window)) {
    void loadProfiles()
    return
  }
  profileObserver = new IntersectionObserver((entries) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    profileObserver?.disconnect()
    void loadProfiles()
  }, { rootMargin: '0px 0px 400px 0px' })
  profileObserver.observe(section.value)
})

watch(displayedReviews, () => nextTick(updateArrows))
onBeforeUnmount(() => {
  observer?.disconnect()
  profileObserver?.disconnect()
})
</script>

<template>
  <section ref="section" class="st-section" aria-labelledby="seller-testimonials-title">
    <div class="st-container">
      <header class="st-heading">
        <h2 id="seller-testimonials-title">Нам доверяют</h2>
        <p>Тысячи пользователей и ТОП-продавцы уже зарабатывают на Playerok</p>
      </header>

      <div class="st-carousel">
        <ul ref="track" class="st-track" aria-label="Отзывы продавцов" :aria-busy="pending" tabindex="0" @scroll.passive="updateArrows">
          <li v-for="review in displayedReviews" :key="review.slug" class="st-card">
            <template v-if="pending">
              <div class="st-placeholder-head" aria-hidden="true">
                <span class="st-placeholder st-placeholder-avatar" />
                <div class="st-placeholder-meta">
                  <span class="st-placeholder st-placeholder-name" />
                  <span class="st-placeholder st-placeholder-rating" />
                </div>
              </div>
              <div class="st-placeholder-body" aria-hidden="true">
                <span v-for="(width, index) in [100, 96, 100, 92, 100, 88, 97]" :key="index" class="st-placeholder" :style="{ width: `${width}%` }" />
              </div>
              <span class="st-placeholder st-placeholder-since" aria-hidden="true" />
            </template>
            <template v-else>
              <NuxtLink :to="profilePath(review)" class="st-seller" no-prefetch>
                <UserAvatar :name="review.name" :src="review.avatar" :size="48" class="st-avatar" aria-hidden="true" />
                <span class="st-seller-info">
                  <strong class="st-name">{{ review.name }} <Icon name="verified-rounded" :size="18" /></strong>
                  <span class="st-rating"><Icon name="star" :size="16" /><strong>{{ review.rating.toFixed(1) }}</strong> {{ reviewCount(review) }}</span>
                </span>
              </NuxtLink>

              <div class="st-preview">
                <div class="st-preview-text">
                  <p v-for="paragraph in review.paragraphs" :key="paragraph">{{ paragraph }}</p>
                </div>
              </div>

              <p class="st-since">на Playerok с {{ registrationMonth(review.registeredAt) }}</p>
              <button type="button" class="st-more" :aria-label="`Читать отзыв продавца ${review.name}`" @click="openReview(review, $event)">
                <span>еще</span>
              </button>
            </template>
          </li>
        </ul>

        <button type="button" class="st-arrow st-prev" :disabled="!hasPrevious" aria-label="Предыдущие отзывы" @click="move(-1)">
          <Icon name="chevron-left" />
        </button>
        <button type="button" class="st-arrow st-next" :disabled="!hasNext" aria-label="Следующие отзывы" @click="move(1)">
          <Icon name="chevron-right" />
        </button>
      </div>
    </div>

    <AppModal :open="modalOpen" :full="selected?.full" title="Отзыв" @close="closeReview">
      <template v-if="selected">
        <NuxtLink :to="profilePath(selected)" class="st-seller" no-prefetch @click="closeReview">
          <UserAvatar :name="selected.name" :src="selected.avatar" :size="48" class="st-avatar" aria-hidden="true" />
          <span class="st-seller-info">
            <strong class="st-name">{{ selected.name }} <Icon name="verified-rounded" :size="18" /></strong>
            <span class="st-rating"><Icon name="star" :size="16" /><strong>{{ selected.rating.toFixed(1) }}</strong> {{ reviewCount(selected) }}</span>
          </span>
        </NuxtLink>
        <div class="st-review">
          <p class="st-review-label">Краткий пересказ отзыва</p>
          <p v-for="paragraph in selected.paragraphs" :key="paragraph">{{ paragraph }}</p>
        </div>
      </template>
      <template #footer>
        <button ref="modalClose" type="button" class="btn btn-primary st-close" @click="closeReview">Закрыть</button>
      </template>
    </AppModal>
  </section>
</template>

<style scoped>
.st-section { color: var(--text-primary); background: var(--bg-primary); border-radius: 20px 20px 0 0; }
.st-container { max-width: 1560px; margin: 0 auto; padding: 32px 0; }
.st-heading { display: flex; flex-direction: column; gap: 8px; margin: 0 16px 24px; }
.st-heading h2 { font-size: 24px; line-height: 32px; font-weight: 700; }
.st-heading p { color: var(--text-secondary); font-size: 14px; line-height: 20px; }
.st-carousel { position: relative; }
.st-track {
  display: flex;
  gap: 12px;
  overflow: auto hidden;
  scrollbar-width: none;
  scroll-behavior: smooth;
  scroll-snap-type: x mandatory;
  scroll-padding-inline: 16px;
  padding: 0 16px;
}
.st-track::-webkit-scrollbar { display: none; }
.st-track:focus-visible { outline-offset: -2px; }
.st-card {
  position: relative;
  display: flex;
  flex: 0 0 min(300px, calc(100vw - 32px));
  flex-direction: column;
  height: 333px;
  padding: 16px;
  overflow: hidden;
  border: 1px solid var(--border-tertiary);
  border-radius: 16px;
  scroll-snap-align: start;
}
.st-seller { display: flex; align-items: center; gap: 12px; width: fit-content; max-width: 100%; }
.st-card .st-seller { position: relative; z-index: 1; }
.st-avatar { width: 40px !important; height: 40px !important; }
.st-seller-info { display: grid; min-width: 0; }
.st-name { display: flex; align-items: center; gap: 4px; font-size: 16px; line-height: 24px; }
.st-seller:hover .st-name { color: var(--brand); }
.st-name .icon, .st-rating .icon { color: var(--brand); }
.st-name .icon { width: 14px; height: 14px; }
.st-rating { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--text-secondary); font-size: 12px; line-height: 18px; }
.st-rating strong { color: var(--text-primary); }
.st-preview { position: relative; flex: 1; min-height: 0; margin-top: 16px; }
.st-preview-text { height: 100%; overflow: hidden; font-size: 12px; line-height: 18px; font-weight: 500; overflow-wrap: anywhere; }
.st-preview-text p + p { margin-top: 16px; }
.st-more {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  color: var(--brand);
}
.st-more span {
  position: absolute;
  right: 16px;
  bottom: 59px;
  padding-left: 32px;
  background: linear-gradient(90deg, transparent, var(--bg-primary) 29px);
  font-size: 12px;
  line-height: 18px;
}
.st-more span::before { content: '… '; color: var(--text-primary); }
.st-more:hover { color: var(--brand-hover); }
.st-more:focus-visible { outline-offset: -3px; }
.st-since { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border-tertiary); color: var(--text-secondary); font-size: 12px; line-height: 18px; }
.st-arrow { display: none; }
.st-placeholder { display: block; border-radius: 4px; background: var(--skeleton); }
.st-placeholder-head { display: flex; align-items: center; gap: 12px; }
.st-placeholder-avatar { flex: 0 0 40px; height: 40px; border-radius: 50%; }
.st-placeholder-meta { display: grid; flex: 1; gap: 8px; }
.st-placeholder-name { width: 45%; height: 16px; }
.st-placeholder-rating { width: 65%; height: 14px; }
.st-placeholder-body { display: flex; flex: 1; flex-direction: column; gap: 12px; padding-block: 16px; }
.st-placeholder-body .st-placeholder { height: 10px; }
.st-placeholder-since { width: 50%; height: 14px; }
.st-review { display: grid; gap: 16px; padding-top: 20px; border-top: 1px solid var(--border-tertiary); }
.st-review-label { color: var(--text-secondary); font-size: 14px; }
.st-close { width: 100%; box-shadow: inset 0 -2px var(--btn-shadow); }

@media (min-width: 720px) {
  .st-container { padding: 40px 0; }
  .st-heading { margin-inline: 20px; }
  .st-heading h2 { font-size: 32px; line-height: 40px; letter-spacing: -.04em; }
  .st-heading p { font-size: 16px; line-height: 24px; }
  .st-track { padding-inline: 20px; scroll-padding-inline: 20px; }
  .st-card { flex-basis: 320px; height: 383px; padding: 24px; border-radius: 24px; }
  .st-avatar { width: 48px !important; height: 48px !important; }
  .st-name { font-size: 18px; line-height: 28px; }
  .st-name .icon { width: 18px; height: 18px; }
  .st-preview { margin-top: 20px; }
  .st-preview-text, .st-more span, .st-rating, .st-since { font-size: 14px; line-height: 20px; }
  .st-preview-text p + p { margin-top: 20px; }
  .st-more span { right: 24px; bottom: 69px; }
  .st-placeholder-avatar { flex-basis: 48px; height: 48px; }
  .st-placeholder-body { padding-block: 20px; }
}

@media (min-width: 1024px) {
  .st-section { border-radius: 0; }
  .st-container { padding: 48px 20px; }
  .st-heading { align-items: center; gap: 12px; margin: 0 0 32px; text-align: center; }
  .st-heading h2 { font-size: 36px; line-height: 44px; }
  .st-track { padding: 0; scroll-padding-inline: 0; }
  .st-card { flex-basis: calc((100% - 24px) / 3); }
  .st-arrow {
    position: absolute;
    top: 50%;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    transform: translateY(-50%);
    border: 2px solid var(--border-tertiary);
    border-radius: 50%;
    background: var(--bg-primary);
    color: var(--text-primary);
  }
  .st-arrow:disabled { visibility: hidden; }
  .st-arrow:hover { background: var(--bg-tertiary); }
  .st-prev { left: 0; }
  .st-next { right: 0; }
}

@media (min-width: 1440px) {
  .st-card { flex-basis: calc((100% - 36px) / 4); }
}

@media (prefers-reduced-motion: reduce) {
  .st-track { scroll-behavior: auto; }
}
</style>
