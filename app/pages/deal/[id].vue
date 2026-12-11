<template>
  <div class="container deal-page">
    <header class="deal-page-head">
      <NuxtLink :to="chatLink" aria-label="Назад"><Icon name="arrow-left" :size="24" /></NuxtLink>
      <h1>{{ deal ? `${active ? 'Активная' : 'Завершенная'} ${buyer ? 'покупка' : 'продажа'}` : 'Сделка' }}</h1>
    </header>
    <template v-if="deal">
      <div class="deal-progress" :class="{ 'deal-progress-problem': deal.hasProblem }" aria-hidden="true">
        <span v-for="step in 3" :key="step" :class="{ filled: step <= progress }" />
      </div>
      <section class="deal-status">
        <h2 :class="statusTone">{{ statusTitle }}</h2>
        <p v-if="statusText">{{ statusText }}</p>
        <div class="deal-shortcuts">
          <NuxtLink v-if="peer?.username" :to="profileLink(peer.username)" class="deal-shortcut">
            <UserAvatar :name="peer.username" :src="imgSize(peer.avatarURL, 144, 144)" :size="72" />
            <span>{{ peer.username }}</span>
          </NuxtLink>
          <NuxtLink v-if="deal.chat?.id" :to="chatLink" class="deal-shortcut">
            <span class="deal-shortcut-icon"><Icon name="tab-nav-chat" :size="32" /></span><span>Чат</span>
          </NuxtLink>
          <div v-if="remaining && deal.status === 'SENT' && !deal.hasProblem" class="deal-shortcut">
            <span class="deal-shortcut-icon" aria-label="Осталось"><Icon name="clock-stopwatch" :size="32" /></span><span>{{ remaining }}</span>
          </div>
          <NuxtLink v-if="deal.hasProblem" :to="viewer?.supportChatId ? `/chats/${viewer.supportChatId}` : '/chats'" class="deal-shortcut">
            <span class="deal-shortcut-icon"><img src="/images/emojis/SpeechBalloon.png" width="32" height="32" alt="" /></span><span>Поддержка</span>
          </NuxtLink>
        </div>
        <div class="deal-actions">
          <button v-if="primaryAction" type="button" class="btn btn-primary" @click="openAction(primaryAction)">{{ dealActions[primaryAction].label }}</button>
          <button v-else-if="waitingText" type="button" class="btn deal-waiting" disabled>{{ waitingText }}</button>
          <NuxtLink v-if="deal.status === 'ROLLED_BACK' && buyer" to="/wallet" class="btn deal-waiting">Перейти к балансу</NuxtLink>
        </div>
        <section v-if="deal.status === 'CONFIRMED' && (deal.testimonial || !deal.hasProblem)" id="review" class="deal-review">
          <DealReviewCard v-if="deal.testimonial" :review="deal.testimonial" :buyer="deal.user" />
          <span v-else-if="!buyer" class="review-empty">Без отзыва</span>
          <div v-if="actions.includes('review')" class="review-prompt">
            <strong>Оставьте отзыв</strong>
            <Rating :value="0" :size="30" selectable @select="openReview" />
          </div>
        </section>
      </section>
      <div class="deal-layout">
        <aside class="deal-details deal-delivery">
          <div class="delivery-sections" :class="{ 'buyer-delivery': buyer }">
            <section v-if="itemData.length" class="deal-section delivery-item">
              <h2>Данные товара</h2>
              <dl><div v-for="field in itemData" :key="field.id"><dt v-if="field.label">{{ field.label }}</dt><dd>{{ field.value }}</dd></div></dl>
            </section>
            <section v-if="method" class="deal-section deal-method">
              <h2>Способ получения</h2><strong>{{ method.name }}</strong><p v-if="method.description">{{ method.description }}</p>
            </section>
            <section v-if="obtainingData.length" class="deal-section delivery-obtaining">
              <h2>Данные для получения</h2>
              <dl><div v-for="field in obtainingData" :key="field.id"><dt v-if="field.label">{{ field.label }}</dt><dd>{{ field.value }}</dd></div></dl>
            </section>
          </div>
          <section class="deal-instructions">
            <h2>{{ buyer ? 'ℹ️ Инструкция после покупки' : 'ℹ️ Инструкция после продажи' }}</h2>
            <ol>
              <li v-for="(instruction, index) in instructions" :key="index" v-html="sanitizeHtml(instruction)" />
            </ol>
            <p>{{ buyer ? buyerWarnings : sellerWarnings }}</p>
          </section>
        </aside>
        <div class="deal-details deal-main">
          <NuxtLink v-if="!buyer && deal.transaction?.operation === 'SELL' && ['PROCESSING', 'CONFIRMED'].includes(deal.transaction?.status ?? '')" to="/wallet" class="deal-transaction">
            <img src="/images/emojis/ShoppingCart.png" width="32" height="32" alt="" />
            <span>Продажа</span><strong v-if="deal.transaction.value != null">+{{ formatPrice(deal.transaction.value) }}</strong>
            <Icon name="chevron-right" :size="20" />
          </NuxtLink>
          <NuxtLink v-if="deal.item?.slug" :to="`/products/${encodeURIComponent(deal.item.slug)}`" class="deal-product">
            <div class="deal-cover">
              <PImg v-if="cover" :src="imgSize(cover, 510, 680)" :fallback-src="cover" width="340" height="255" alt="" eager />
            </div>
            <strong v-if="amount != null" class="deal-price">{{ formatPrice(amount) }} <del v-if="deal.item.rawPrice && deal.item.rawPrice > amount">{{ formatPrice(deal.item.rawPrice) }}</del></strong>
            <span>{{ deal.item.name }}</span>
            <span v-if="deal.item.user?.testimonialCounter" class="deal-product-rating">
              <Rating :value="deal.item.user.rating" :size="14" /><span>{{ formatNumber(deal.item.user.testimonialCounter) }} {{ plural(deal.item.user.testimonialCounter, 'отзыв', 'отзыва', 'отзывов') }}</span>
            </span>
          </NuxtLink>
          <section v-if="logs.length" class="deal-logs">
            <div v-for="log in shownLogs" :key="log.id">
              <span>{{ logTitle(log) }}</span><time :datetime="log.createdAt">{{ dateLabel(log.createdAt) }}</time>
            </div>
            <button v-if="!showAllLogs && logs.length > 4" type="button" @click="showAllLogs = true">ещё</button>
          </section>
        </div>
      </div>
      <div v-if="secondaryActions.length" class="deal-secondary">
        <button v-for="action in secondaryActions" :key="action" type="button" class="deal-danger" @click="openAction(action)">
          <svg v-if="action === 'report'" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 20V4h2v16H5Zm14.976-14.783L19 4H9v11h8.802l2.174-9.783Z" /></svg>
          <Icon v-else name="arrow-left" :size="24" />{{ dealActions[action].label }}
        </button>
      </div>
      <div v-if="buyer && deal.item?.user?.id" ref="sellerItemsAnchor" class="deal-seller-items">
        <template v-if="sellerItemsLoading || sellerItems.length">
          <h2>Другие товары {{ deal.item.user.username }}</h2>
          <ItemGrid :items="sellerItems" :loading="sellerItemsLoading" :skeletons="5" />
        </template>
      </div>
    </template>
    <div v-else-if="pending" aria-busy="true" aria-label="Загружаем сделку">
      <div class="deal-progress" aria-hidden="true"><span v-for="step in 3" :key="step" class="skeleton" /></div>
      <div class="deal-status deal-status-skeleton">
        <span class="skeleton deal-skeleton-title" /><span class="skeleton deal-skeleton-caption" />
        <div class="deal-shortcuts"><span v-for="shortcut in 2" :key="shortcut" class="skeleton deal-skeleton-avatar" /></div>
        <span class="skeleton deal-skeleton-action" />
      </div>
      <div class="deal-layout">
        <div class="deal-details deal-delivery"><span class="skeleton deal-skeleton-info" /><span class="skeleton deal-skeleton-caption" /></div>
        <div class="deal-details deal-main"><span class="skeleton deal-skeleton-cover" /><span class="skeleton deal-skeleton-title" /><span class="skeleton deal-skeleton-caption" /></div>
      </div>
    </div>
    <div v-else class="deal-empty">
      <p>{{ loadError || 'Сделка не найдена' }}</p>
      <button v-if="loadError" type="button" class="btn" @click="load">Повторить</button>
    </div>

    <DealProblemModal v-if="deal" :open="reportOpen" :deal="deal" @close="reportOpen = false" @updated="deal = $event" />
    <AppModal :open="!!selected" :title="selected ? dealActions[selected].title : ''" @close="closeAction">
      <div v-if="selected" class="deal-dialog">
        <img v-if="checklistText" class="deal-modal-icon" src="/images/emojis/confirm-receipt-box.png" alt="" width="88" height="88" />
        <p v-if="actionDescription" :class="{ 'deal-dialog-caption': checklistText }">{{ actionDescription }}</p>
        <label v-if="checklistText" class="deal-checklist"><input v-model="checked" type="checkbox" />{{ checklistText }}</label>
        <details v-if="selected === 'refund'" class="deal-refund-note">
          <summary>Обезопасьте себя</summary>
          <p>Перед возвратом средств убедитесь, что покупатель не имеет доступа к товару и не причинит вам ущерб</p>
        </details>
        <template v-if="reviewAction">
          <div class="review-rating"><Rating :value="rating" :size="30" selectable @select="rating = $event" /></div>
          <textarea v-model="text" rows="3" maxlength="200" placeholder="Напишите отзыв" aria-label="Текст отзыва" :aria-invalid="!!reviewError" />
          <p v-if="reviewError" class="deal-error">{{ reviewError }}</p>
        </template>
        <p v-if="error" class="deal-error" role="alert">{{ error }}</p>
      </div>
      <template #footer>
        <div v-if="selected" class="deal-modal-buttons">
          <button v-if="checklistText" type="button" class="btn" :disabled="saving" @click="closeAction">Отменить</button>
          <button type="button" class="btn btn-primary deal-submit" :disabled="!canSubmit || saving" @click="submit">
            {{ saving ? 'Сохраняем…' : checklistText ? 'Подтвердить' : reviewAction ? 'Отправить' : dealActions[selected].label }}
          </button>
        </div>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { chatIdPattern } from '#shared/utils/chat'
import { availableDealActions, dealActions, dealCaption, type DealAction, type DealDetails } from '#shared/utils/deal'
import type { CatalogItem } from '~/composables/useApi'

definePageMeta({
  key: route => route.path,
  layout: 'game',
  middleware: (to) => {
    if (!useCookie('pl_token').value) return navigateTo({ path: '/profile/auth', query: { returnUrl: to.fullPath } })
  },
})
useSeoMeta({ title: 'Сделка', robots: 'noindex' })
const route = useRoute()
const id = String(route.params.id)
const { gql, catalog } = useApi()
const { viewer, token, load: loadViewer } = useViewer()
const dealPrefetch = useChatDealPrefetch(token)
const { link: profileLink } = useProfile()
const retry = useReadRetry(`deal:${id}`)
let readTimer: ReturnType<typeof setTimeout> | undefined
let readRequest: AbortController | undefined
const deal = shallowRef<DealDetails>()
const pending = ref(true)
const loadError = ref('')
const selected = ref<DealAction>()
const saving = ref(false)
const error = ref('')
const rating = ref(0)
const text = ref('')
const reportOpen = ref(false)
const checked = ref(false)
const showAllLogs = ref(false)
const sellerItemsAnchor = ref<HTMLElement>()
const sellerItemsLoading = ref(false)
const sellerItems = shallowRef<CatalogItem[]>([])
const categoryInstructions = shallowRef<string[]>([])
const logLabels: Record<string, [string, string]> = {
  CREATED: ['создал', 'товар'],
  PAID: ['оплатил', 'покупку'],
  SENT: ['выполнил', 'заказ'],
  DEAL_CONFIRMED: ['подтвердил', 'получение'],
  DEAL_ROLLED_BACK: ['сделал', 'возврат средств'],
  DEAL_FAILED: ['отменил', 'сделку'],
  PROBLEM_REPORTED: ['сообщил', 'о проблеме'],
  PROBLEM_RESOLVED: ['решил', 'проблему'],
  ITEM_EDITED: ['отредактировал', 'товар'],
}
const sellerInstructions = [
  'Удержание средств: средства удерживаются на стороне площадки для безопасности сделки.',
  'Выполнение заказа: просмотрите чат вашей сделки и выполните заказ. У вас есть 24 часа чтобы предоставить товар. Нажмите кнопку “Я выполнил” в том случае, если товар был предоставлен покупателю. После нажатия, сделка перейдет на этап подтверждения покупателем.',
  'Проверка товара: если все в порядке, покупатель подтвердит получение. В ином случае, после выполнения заказа Playerok автоматически подтвердит получение по истечению таймера на странице сделки.',
  'Решение проблемы: помогите покупателю, если у него возникла проблема с получением товара. Если покупатель сообщит о проблеме — администрация вмешается в сделку. Сделка не завершится, пока проблема не будет решена.',
  'Завершение сделки: после подтверждения получения вам будет перечислена оплата. Для безопасности сделки средства будут находиться 🔒 В Заморозке. Их можно использовать только для оплаты Премиум-статусов. Через 48 часов средства размораживаются и доступны к выплате.',
]
const sellerWarnings = `❗️ Запрещено:
⛔ Нажимать «Я выполнил» до того, как покупатель получит товар.
⛔ Вести переписку за пределами Playerok.
⛔ Запрашивать оплату на прямые реквизиты.
⛔ Не разглашайте данные, связанные с вашим профилем Playerok (пароль от почты профиля или код для входа в профиль).
⛔ Не переходите по подозрительным ссылкам.

🔰  В случае нарушения правил площадки ваш профиль будет заблокирован. Служба поддержки Playerok готова ответить на ваши вопросы 24/7.
Желаем удачных сделок! 💙`
const buyerInstructions = [
  'Удержание средств: средства удерживаются на стороне площадки для безопасности вашей сделки.',
  'Данные товара: ознакомьтесь с данными от товара, которые продавец указал при публикации.',
  'Чат с продавцом: если данных недостаточно и у вас возникли вопросы, или вам понадобилась дополнительная информация — свяжитесь с продавцом в чате сделки.',
  'Решение проблемы: в случае возникновения проблем попробуйте решить их напрямую с продавцом. Нажмите на кнопку “Сообщить о проблеме” чтобы воспользоваться помощью администрации, если решить проблему с продавцом не удалось. Сделка не завершится, пока проблема не будет решена.',
  'Выполнение заказа: у продавца есть 24 часа чтобы предоставить товар.',
  'Проверка товара: проверьте товар после того, как продавец отметит заказ выполненным. Убедитесь, что товар соответствует описанию.',
  'Подтверждение получения: после выполнения заказа продавцом, на странице сделки появится таймер. Сделка подтвердится автоматически по истечению времени, если вы не сообщите о проблеме. Продавец не получит оплату, пока вы не подтвердите получение товара.',
  'Завершение сделки: после подтверждения получения товара сделка считается завершенной и продавцу перечисляется оплата.',
]
const buyerWarnings = `❗️ Для безопасности сделки:
⛔ Не ведите переписку за пределами Playerok.
⛔ Не отправляйте денежные средства на прямые реквизиты продавца.
⛔ Не разглашайте данные, связанные с вашим профилем Playerok (пароль от почты профиля или код для входа в профиль).
⛔ Не переходите по подозрительным ссылкам.

🔰 Служба поддержки Playerok готова помочь вам 24/7 в случае возникновения проблем.
Желаем удачных сделок! 💙`
function logTitle(log: NonNullable<DealDetails['logs']>[number]) {
  const event = log.event === 'CONFIRMED' ? 'DEAL_CONFIRMED' : log.event === 'ROLLED_BACK' ? 'DEAL_ROLLED_BACK' : log.event
  const staff = !!log.user?.role && /ADMIN|MODERATOR|SUPPORT|STAFF/.test(log.user.role)
  if (!log.user && event === 'SENT') return 'Заказ выполнен автоматически'
  if (!log.user && event === 'DEAL_CONFIRMED') return 'Получение подтверждено автоматически'
  if (!staff && event === 'PROBLEM_RESOLVED') return 'Проблема решена'
  const words = logLabels[event]
  if (!words) return 'Действие совершено'
  const own = !!log.user && log.user.id === viewer.value?.id
  const actor = own ? 'Вы' : staff ? '🔰 Поддержка' : log.user?.username || 'Система'
  return `${actor} ${words[0]}${own ? 'и' : staff || !log.user ? 'а' : ''} ${words[1]}`
}
function dateLabel(date: string) {
  return humanDate(date)
}
const active = computed(() => ['PENDING', 'PAID', 'SENT'].includes(deal.value?.status ?? ''))
const buyer = computed(() => deal.value?.direction === 'IN')
const instructions = computed(() => categoryInstructions.value.length ? categoryInstructions.value : buyer.value ? buyerInstructions : sellerInstructions)
const peer = computed(() => buyer.value ? deal.value?.item?.user : deal.value?.user)
const logs = computed(() => [...(deal.value?.logs ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
const shownLogs = computed(() => showAllLogs.value ? logs.value : logs.value.slice(0, 4))
const remaining = useItemTimeRemaining(computed(() => active.value ? deal.value?.statusExpirationDate : null))
const payoutTime = useItemTimeRemaining(computed(() => deal.value?.transaction?.statusExpirationDate))
const actions = computed(() => !pending.value && deal.value && viewer.value?.id ? availableDealActions(deal.value, viewer.value.id) : [])
const primaryAction = computed(() => deal.value?.hasProblem ? actions.value.find(action => action === 'resolve') :
  actions.value.find(action => action === 'fulfill' || action === 'confirm'))
const secondaryActions = computed(() => actions.value.filter(action => action === 'report' || action === 'refund'))
const progress = computed(() => ['CONFIRMED', 'ROLLED_BACK'].includes(deal.value?.status ?? '') ? 3 : deal.value?.status === 'SENT' ? 2 : 1)
const waitingText = computed(() => {
  if (deal.value?.hasProblem) return 'Проблема не решена'
  if (buyer.value && deal.value?.status === 'PAID') return 'Продавец выполняет заказ'
  if (!buyer.value && deal.value?.status === 'SENT') return 'Покупатель проверяет товар'
  return ''
})
const statusTitle = computed(() => {
  if (!deal.value) return ''
  if (deal.value.hasProblem) return 'Проблема'
  switch (deal.value.status) {
    case 'PAID': return buyer.value ? 'В процессе' : 'Выполните заказ'
    case 'SENT': return buyer.value ? 'Подтвердите получение' : 'Ожидание подтверждения'
    case 'CONFIRMED': return 'Завершено'
    default: return dealCaption(deal.value)
  }
})
const statusTone = computed(() => {
  if (deal.value?.hasProblem || deal.value?.status === 'ROLLED_BACK') return 'deal-danger'
  if (deal.value?.status === 'CONFIRMED') return 'deal-muted'
  if (deal.value?.status === (buyer.value ? 'SENT' : 'PAID')) return 'deal-blue'
  return ''
})
const statusText = computed(() => {
  if (!deal.value) return ''
  if (deal.value.hasProblem) return buyer.value
    ? 'Решите проблему с продавцом. Мы проверим сделку в ближайшее время. Если проблема решена, нажмите “Проблема решена”'
    : 'Решите проблему с покупателем. Мы проверим сделку в ближайшее время'
  switch (deal.value.status) {
    case 'PAID': return buyer.value
      ? 'Прочитайте данные товара и напишите продавцу в чате, чтобы получить товар'
      : 'Напишите покупателю в чате и передайте товар. После чего нажмите “Я выполнил”'
    case 'SENT': return buyer.value
      ? 'Продавец выполнил заказ. Проверьте товар, после чего подтвердите получение'
      : 'Заказ выполнен. Вы получите оплату после того, как покупатель подтвердит получение'
    case 'CONFIRMED': return buyer.value ? 'Вы подтвердили получение товара. Оплата перечислена продавцу' :
      `Покупатель подтвердил получение товара. ${payoutTime.value ? `Оплата будет зачислена на ваш баланс и доступна к выплате: через ${payoutTime.value}` : 'Оплата зачислена на ваш баланс и доступна к выплате'}`
    case 'ROLLED_BACK': return buyer.value
      ? 'Продавец сделал возврат средств. Средства зачислены на ваш баланс'
      : 'Вы сделали возврат средств. Средства возвращены покупателю на баланс'
    default: return deal.value.statusDescription
  }
})
const chatLink = computed(() => deal.value?.chat?.id ? `/chats/${deal.value.chat.id}` : '/chats')
const amount = computed(() => deal.value?.item?.price ?? deal.value?.transaction?.value)
const cover = computed(() => deal.value?.item?.isAttachmentsForbidden ? null : deal.value?.item?.attachments?.[0]?.url)
const method = computed(() => deal.value?.item?.obtainingType)
watch([() => deal.value?.item?.category?.id, () => method.value?.id, buyer], async ([gameCategoryId, obtainingTypeId, isBuyer], _, onCleanup) => {
  categoryInstructions.value = []
  if (!gameCategoryId) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    const data = await gql<{ gameCategoryInstructions: { edges: { node: { text: string } | null }[] } }>('gameCategoryInstructions', {
      pagination: { first: 24 }, filter: { gameCategoryId, obtainingTypeId, type: isBuyer ? 'FOR_BUYER' : 'FOR_SELLER' },
    }, undefined, controller.signal)
    if (!controller.signal.aborted) categoryInstructions.value = data.gameCategoryInstructions.edges.flatMap(({ node }) => node?.text || [])
  } catch {}
})
watch(sellerItemsAnchor, (element, _, onCleanup) => {
  const item = deal.value?.item
  const seller = item?.user?.id
  if (!element || !seller) return
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    observer.disconnect()
    sellerItemsLoading.value = true
    void catalog('', { sellerIds: [seller], excludeItemIds: item?.id ? [item.id] : undefined }, { size: 10 })
      .then(result => { sellerItems.value = result.items })
      .catch(() => undefined)
      .finally(() => { sellerItemsLoading.value = false })
  }, { rootMargin: '120px' })
  observer.observe(element)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
const canReadDelivery = computed(() => ['PAID', 'SENT', 'CONFIRMED'].includes(deal.value?.status ?? ''))
const itemData = computed(() => !canReadDelivery.value ? [] : [
  ...(deal.value?.item?.dataFields ?? []).filter(field => field.value),
  ...(deal.value?.item?.comment ? [{ id: 'comment', label: 'Комментарий', value: deal.value.item.comment }] : []),
])
const obtainingData = computed(() => !canReadDelivery.value ? [] : [
  ...(deal.value?.obtainingFields ?? []).filter(field => field.value),
  ...(deal.value?.commentFromBuyer ? [{ id: 'comment', label: 'Комментарий покупателя', value: deal.value.commentFromBuyer }] : []),
])
const reviewAction = computed(() => selected.value === 'review')
const reviewError = computed(() => text.value.trim().length > 0 && text.value.trim().length < 10 ? 'Введите от 10 символов' :
  rating.value > 0 && rating.value < 4 && !text.value.trim() ? 'Напишите отзыв' : '')
const checklistText = computed(() => selected.value === 'fulfill' ? 'Я передал(а) товар покупателю и выполнил(а) заказ' :
  selected.value === 'confirm' ? 'Я подтверждаю получение товара' : selected.value === 'refund' ? 'Я подтверждаю возврат средств' : '')
const actionDescription = computed(() => {
  const action = selected.value && dealActions[selected.value]
  return action && 'description' in action ? action.description : ''
})
const canSubmit = computed(() => reviewAction.value ? rating.value > 0 && !reviewError.value : checklistText.value ? checked.value : !!selected.value)

async function load() {
  if (!chatIdPattern.test(id)) { pending.value = false; return }
  if (readRequest) return
  const controller = new AbortController()
  readRequest = controller
  const session = token.value
  let timeout: ReturnType<typeof setTimeout> | undefined
  let willRetry = false
  pending.value = true
  loadError.value = ''
  try {
    const entry = dealPrefetch.take(id)
    const warmed = await entry?.result
    if (controller.signal.aborted || token.value !== session) return
    if (entry && warmed) {
      deal.value = warmed
      if (Date.now() - entry.startedAt < 30_000) return
    }
    timeout = setTimeout(() => controller.abort(), 8000)
    const data = await gql<{ deal: DealDetails | null }>('deal', { id }, retry.onResponse, controller.signal)
    if (!controller.signal.aborted && token.value === session) deal.value = data.deal ?? undefined
  } catch (cause: any) {
    if (readRequest !== controller) return
    const status = cause.statusCode ?? cause.status
    if (controller.signal.aborted || status === 408 || status === 429 || status >= 500 || (cause?.name === 'FetchError' && !status)) {
      willRetry = true
      if (!retry.waiting.value) readTimer = setTimeout(() => { void load() }, controller.signal.aborted ? 500 : 5000)
    } else {
      deal.value = undefined
      loadError.value = cause?.data?.message || cause?.message || 'Не удалось загрузить сделку'
    }
  } finally {
    clearTimeout(timeout)
    if (readRequest === controller) {
      readRequest = undefined
      pending.value = willRetry
    }
  }
}

function openAction(action: DealAction) {
  if (action === 'report') { reportOpen.value = true; return }
  selected.value = action
  checked.value = false
  error.value = ''
  rating.value = 0
  text.value = ''
}
function openReview(value: number) {
  openAction('review')
  rating.value = value
}
function closeAction() { if (!saving.value) selected.value = undefined }
async function submit() {
  if (!canSubmit.value || saving.value || !selected.value) return
  const action = selected.value
  saving.value = true
  error.value = ''
  try {
    const updated = await $fetch<{ deal: DealDetails }>('/api/deals/action', {
      method: 'POST', body: { id, action, text: text.value, rating: rating.value }, retry: 0,
    })
    deal.value = updated.deal
    selected.value = undefined
    if (action === 'confirm' && actions.value.includes('review')) openAction('review')
  } catch (cause: any) {
    error.value = cause?.data?.message || 'Не удалось выполнить действие'
  } finally {
    saving.value = false
  }
}
onMounted(() => { void load(); void loadViewer() })
retry.refreshWhenReady(load)
onBeforeUnmount(() => {
  clearTimeout(readTimer)
  const controller = readRequest
  readRequest = undefined
  controller?.abort()
})
watch([() => route.hash, actions], ([hash, available]) => {
  if (hash === '#review' && available.includes('review') && !selected.value) openAction('review')
})
</script>

<style scoped>
.deal-page { max-width: 1560px; padding-bottom: 90px; }
.deal-page-head { display: flex; position: relative; align-items: center; justify-content: center; gap: 20px; min-height: 52px; padding-block: 12px; }
.deal-page-head a { position: absolute; left: 0; display: flex; }
.deal-page-head h1 { font-size: 16px; }
.deal-progress { display: flex; gap: 6px; margin-bottom: 1px; }
.deal-progress span { flex: 1; height: 6px; border-radius: 8px; background: var(--gray-3); }
.deal-progress .filled { background: var(--brand); }
.deal-progress-problem .filled { background: var(--red); }
.deal-status { display: grid; justify-items: center; gap: 4px; padding: 16px; margin-bottom: 16px; background: var(--gray-5); text-align: center; }
.deal-status h2, .deal-section h2 { font-size: 20px; }
.deal-status > p { font-size: 14px; white-space: pre-wrap; }
.deal-shortcuts { display: flex; justify-content: center; gap: 16px; max-width: 100%; margin-top: 16px; }
.deal-shortcut { display: grid; gap: 4px; justify-items: center; color: var(--text-secondary); font-size: 14px; overflow-wrap: anywhere; }
.deal-shortcut-icon { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: var(--bg-primary); color: var(--text-primary); font-size: 34px; }
.deal-shortcut > :first-child { width: 56px !important; height: 56px !important; }
.deal-muted, .deal-method p, .deal-section dt { color: var(--text-secondary); }
.deal-blue { color: var(--brand); }
.deal-layout { display: grid; gap: 32px; }
.deal-details, .deal-section, .deal-dialog { display: grid; gap: 16px; align-content: start; min-width: 0; }
.deal-actions, .deal-review { display: grid; gap: 12px; width: min(449px, 100%); }
.deal-actions:not(:empty) { margin-top: 16px; }
.deal-actions .btn, .deal-review .btn { width: 100%; }
.deal-waiting, .review-empty { background: var(--bg-primary); }
.deal-waiting:disabled { opacity: 1; color: var(--text-secondary); }
.deal-transaction { display: flex; align-items: center; gap: 12px; padding: 10px 16px; border-radius: 8px; background: var(--bg-secondary); }
.deal-transaction strong { margin-left: auto; }
.deal-product { display: grid; gap: 4px; min-width: 0; overflow-wrap: anywhere; }
.deal-cover { aspect-ratio: 4 / 3; overflow: hidden; border-radius: 12px; background: var(--bg-secondary); }
.deal-cover img { width: 100%; height: 100%; object-fit: cover; }
.deal-price { padding-top: 3px; color: var(--green); }
.deal-section { gap: 12px; background: var(--bg-secondary); padding: 12px 16px; border-radius: 8px; }
.deal-section dt, .deal-method p { font-size: 14px; }
.deal-section dl { display: grid; gap: 10px; margin: 0; }
.deal-section dd { margin: 2px 0 0; overflow-wrap: anywhere; }
.deal-instructions { display: grid; gap: 12px; font-size: 14px; line-height: 1.55; }
.deal-instructions h2 { font-size: 20px; }
.deal-instructions ol { list-style: decimal; padding-inline-start: 22px; display: grid; gap: 8px; }
.deal-instructions p { white-space: pre-wrap; }
.deal-review { text-align: left; }
.deal-review:not(:empty) { margin-block: 16px 4px; }
.review-empty { display: grid; place-items: center; min-height: 64px; border-radius: 8px; color: var(--text-secondary); font-size: 20px; }
.deal-method p, .deal-section dd { white-space: pre-wrap; }
.delivery-sections { display: grid; gap: 16px; }
.delivery-sections:empty { display: none; }
.delivery-obtaining { order: -1; }
.buyer-delivery .delivery-obtaining { order: 1; }
.deal-product-rating { display: flex; align-items: center; gap: 6px; color: var(--text-secondary); font-size: 12px; }
.deal-price del { color: var(--text-secondary); font-size: 13px; font-weight: 400; }
.review-prompt, .review-rating { display: grid; justify-items: center; gap: 12px; text-align: center; }
.deal-logs { display: grid; gap: 12px; padding-top: 16px; border-top: 1px solid var(--divider); }
.deal-logs div { display: grid; gap: 2px; font-size: 14px; color: var(--text-secondary); }
.deal-logs div > span { font-weight: 600; }
.deal-logs time { color: var(--text-secondary); font-size: 12px; }
.deal-logs button { justify-self: start; color: var(--brand); }
.deal-secondary { display: grid; margin-top: 32px; }
.deal-secondary button { display: flex; align-items: center; gap: 12px; padding-block: 16px; border-top: 1px solid var(--divider); text-align: left; }
.deal-danger, .deal-error { color: var(--red); }
.deal-dialog textarea { width: 100%; padding: 10px 12px; border: 0; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); }
.deal-seller-items:not(:empty) { border-top: 1px solid var(--divider); margin-top: 32px; padding-top: 24px; }
.deal-seller-items h2 { font-size: 20px; margin-bottom: 16px; }
.deal-modal-icon { justify-self: center; }
.deal-dialog-caption { text-align: center; white-space: pre-wrap; color: var(--text-secondary); }
.deal-checklist { display: flex; gap: 12px; align-items: center; border-radius: 8px; background: var(--bg-tertiary); padding: 14px 16px; cursor: pointer; }
.deal-checklist input { flex: none; width: 24px; height: 24px; accent-color: var(--brand); }
.deal-modal-buttons { display: flex; gap: 12px; width: 100%; }
.deal-modal-buttons .btn { flex: 1; }
.deal-empty { padding-block: 36px; display: grid; justify-items: center; gap: 12px; }
.deal-skeleton-action { height: 48px; }
.deal-skeleton-title { width: min(60%, 220px); height: 24px; }
.deal-skeleton-caption { width: min(95%, 400px); height: 16px; }
.deal-shortcuts .deal-skeleton-avatar { width: 56px; height: 56px; border-radius: 50%; }
.deal-skeleton-action { width: min(100%, 449px); margin-top: 16px; }
.deal-skeleton-info { height: 144px; width: 100%; }
.deal-skeleton-cover { aspect-ratio: 4 / 3; width: 100%; }
.deal-status-skeleton .skeleton { background: var(--bg-quaternary); }
.deal-refund-note summary { cursor: pointer; }
.deal-refund-note p { padding-top: 8px; color: var(--text-secondary); }
@media (min-width: 768px) {
  .deal-page-head { min-height: 64px; }
  .deal-progress { gap: 10px; }
  .deal-progress span { height: 8px; }
  .deal-status { gap: 8px; padding: 20px; margin-bottom: 20px; }
  .deal-shortcuts { gap: 20px; }
  .deal-shortcut > :first-child { width: 72px !important; height: 72px !important; }
  .deal-actions:not(:empty), .deal-review:not(:empty) { margin-top: 20px; }
  .deal-cover { border-radius: 16px; }
}
@media (min-width: 1200px) {
  .deal-page-head { justify-content: flex-start; }
  .deal-page-head a { position: static; }
  .deal-progress span:first-child { border-radius: 0 8px 8px 0; }
  .deal-progress span:last-child { border-radius: 8px 0 0 8px; }
  .deal-status { border-radius: 8px; }
  .deal-layout { grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; }
  .deal-main { grid-column: 2; }
  .deal-secondary button { padding-block: 32px; }
}
@media (min-width: 1440px) { .deal-layout { gap: 82px; } }
</style>
