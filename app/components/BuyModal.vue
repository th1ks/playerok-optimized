<template>
  <AppModal :open="open" :title="step === 1 ? 'Получение' : 'Оплата'" :back="step === 2 && !quickDeal" class="bm" @close="!busy && emit('close')" @back="!busy && (step = 1)">
    <template v-if="!quickDeal" #top>
      <div class="bm-bars" aria-hidden="true"><span class="bm-bar on" /><span class="bm-bar" :class="{ on: step === 2 }" /></div>
    </template>

    <!-- step 1: how the item is delivered + comment -->
    <form v-if="step === 1" id="bm-step1" class="bm-body" @submit.prevent="step = 2">
      <div v-if="item?.obtainingType" class="bm-method">
        <div class="bm-method-title"><img src="/images/emojis/box.png" alt="" width="20" height="20" class="bm-emoji" /> Способ получения</div>
        <p class="bm-method-name">{{ item.obtainingType.name }}</p>
        <p v-if="item.obtainingType.description" class="bm-method-desc">{{ item.obtainingType.description }}</p>
      </div>
      <label v-if="!item?.category?.noCommentFromBuyer && !item?.obtainingType?.noCommentFromBuyer" class="bm-field">
        <input v-model="comment" name="commentFromBuyer" placeholder="Комментарий продавцу" autocomplete="off" maxlength="500" />
      </label>
      <h3 class="bm-h2">Вы получите после оплаты</h3>
      <ul class="bm-list">
        <li><img src="/images/emojis/Lock.png" alt="" width="20" height="20" class="bm-emoji" /> Данные товара</li>
        <li><img src="/images/emojis/Info.png" alt="" width="20" height="20" class="bm-emoji" /> Инструкция после покупки</li>
        <li><img src="/images/emojis/SpeechBalloon.png" alt="" width="20" height="20" class="bm-emoji" /> Будет доступен чат с продавцом</li>
      </ul>
    </form>

    <!-- step 2: payment method -->
    <form v-else id="bm-step2" class="bm-body" @submit.prevent="pay">
      <label v-for="field in quickDeal?.fields" :key="field.key" class="bm-field bm-quick-field">
        <input v-model.trim="quickValues[field.key]" :placeholder="field.label" :aria-label="field.label" :required="field.required" autocomplete="off" />
      </label>
      <PaymentProviderList v-if="paymentOptions.length" v-model="provider" :options="paymentOptions" name="providerId" :disabled="busy" />
      <p v-else role="status">Доступных способов оплаты нет</p>
      <label v-if="needsCode && codeSent" class="fi bm-code">
        <input v-model.trim="code" class="fi-input" placeholder="Код из письма" inputmode="numeric"
          autocomplete="one-time-code" maxlength="8" :disabled="busy" />
        <span class="fi-label">Код из письма</span>
      </label>
    </form>

    <template #footer>
      <button v-if="step === 1" type="submit" form="bm-step1" class="bm-next">Далее</button>
      <PaymentCheckoutFooter v-else :amount="formatPrice(view?.price ?? 0)" caption="Покупка" form="bm-step2"
        :busy="busy" :disabled="!canPay" :action="payLabel" />
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import PaymentCheckoutFooter from './PaymentCheckoutFooter.vue'
import PaymentProviderList from './PaymentProviderList.vue'
import type { QuickDealCheckout } from '#shared/utils/quickDealCheckout'
import { topUpProvidersForAmount } from '#shared/utils/topUpCheckout'
/**
 * Two-step purchase dialog, as on the original: "Получение" (delivery method, comment, what you get)
 * and "Оплата" (payment method). Submitting creates the deal on Playerok's backend with the user's
 * session and sends the browser to the payment system; a guest is sent to the login page first.
 */
const props = defineProps<{ open: boolean; item: any | null; view: { price: number; slug: string } | null; quickDeal?: QuickDealCheckout }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const PROVIDERS = [
  { id: 'SBP', name: 'СБП' },
  { id: 'BANK_CARD_RU', name: 'Банковская карта' },
  { id: 'BANK_CARD', name: 'Иностранная карта' },
  { id: 'BANK_CARD_BY', name: 'Карта Беларуси' },
  { id: 'CRYPTO', name: 'Криптовалюта' },
]

const route = useRoute()
const router = useRouter()
const { gql } = useApi()
const { viewer, wallet, load, clearSession } = useViewer()
const { methods } = useCheckoutMethods()
const { show: showErrorToast } = useErrorToast()

const step = ref<1 | 2>(props.quickDeal ? 2 : 1)
const comment = ref('')
const provider = ref('SBP')
const busy = ref(false)
const code = ref('')
const codeSent = ref(false)
const quickValues = ref<Record<string, string>>({})
const missingFields = computed(() => props.quickDeal?.fields.some(field => field.required && !quickValues.value[field.key]?.trim()))
const paymentOptions = computed(() => {
  const cached = methods.value.ITEM
  if (!cached) return PROVIDERS
  const balance = wallet.value?.frozen ? 0 : wallet.value?.available ?? 0
  return topUpProvidersForAmount(cached, props.view?.price ?? 0, balance).flatMap(option => {
    if (option.id === 'LOCAL') return wallet.value ? [{ id: option.id, name: option.name, detail: formatPrice(balance) }] : []
    return PROVIDERS.some(known => known.id === option.id) ? [{ id: option.id, name: option.name, detail: '' }] : []
  })
})
const needsCode = computed(() => provider.value === 'LOCAL' && !!wallet.value?.protectedBalance)
const payLabel = computed(() => provider.value !== 'LOCAL' ? 'Перейти к оплате' : needsCode.value && !codeSent.value ? 'Получить код' : 'Оплатить с баланса')
const canPay = computed(() => !busy.value && !missingFields.value && paymentOptions.value.some(option => option.id === provider.value) &&
  (!needsCode.value || !codeSent.value || /^\d{4,8}$/.test(code.value)))

watch(paymentOptions, (options) => {
  if (!options.some(option => option.id === provider.value)) provider.value = options[0]?.id ?? ''
}, { immediate: true })

watch(() => props.open, (v) => {
  if (!v) return
  step.value = props.quickDeal ? 2 : 1
  quickValues.value = { ...props.quickDeal?.values }
  codeSent.value = false
  code.value = ''
}, { immediate: true })

function goToLogin(expired = false) {
  if (expired) clearSession()
  emit('close')
  return router.push({ path: '/login', query: { returnUrl: route.fullPath } })
}

async function pay() {
  if ((!props.item && !props.quickDeal) || !canPay.value) return
  // guests log in first and come back to this item
  if (!viewer.value) {
    await load().catch(() => null)
    if (!viewer.value) { await goToLogin(); return }
  }
  busy.value = true
  try {
    if (needsCode.value && !codeSent.value) {
      const { sendFundsProtectionEmailCode: sent } = await gql<{ sendFundsProtectionEmailCode: boolean }>('sendFundsProtectionEmailCode', {
        input: { type: 'WALLET_PAYMENT' },
      })
      if (!sent) throw new Error('Не удалось отправить код')
      codeSent.value = true
      return
    }
    const confirmationCode = needsCode.value ? code.value : undefined
    const quickDeal = props.quickDeal
    const tx = quickDeal ? await $fetch<{ props?: { paymentURL?: string; dealId?: string } }>('/api/quick-deal/checkout', {
      method: 'POST',
      body: {
        itemId: quickDeal.itemId,
        transactionProviderId: provider.value,
        confirmationCode,
        fields: quickDeal.fields.flatMap(field => {
          const value = quickValues.value[field.key]?.trim()
          return value ? [quickDeal.automated ? { code: field.code, value } : { fieldId: field.fieldId, value }] : []
        }),
        automated: quickDeal.automated,
      },
      retry: 0,
    }) : (await gql<{ createDeal: any }>('createDeal', {
      input: { itemId: props.item.id, transactionProviderId: provider.value, commentFromBuyer: comment.value.trim() || undefined, confirmationCode },
    }))?.createDeal
    const url: string | undefined = tx?.props?.paymentURL
    const dealId: string | undefined = tx?.props?.dealId
    if (url) { window.location.href = url; return }
    if (dealId) { await navigateTo(`/deal/${encodeURIComponent(dealId)}`); return }
    showErrorToast('Не удалось начать оплату. Попробуйте ещё раз.')
  } catch (e: any) {
    if (e?.statusCode === 401 || e?.errors?.some((entry: any) => entry.extensions?.code === 'UNAUTHENTICATED' || entry.extensions?.http?.status === 401)) {
      await goToLogin(true)
      return
    }
    showErrorToast(e?.data?.message || e?.data?.statusMessage || e?.errors?.[0]?.message || e?.message || 'Не удалось начать оплату. Попробуйте ещё раз.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.bm-bars { display: flex; gap: 10px; margin: -4px 0 20px; }
.bm-bar { flex: 1; height: 8px; background: var(--gray-3); border-radius: 8px 0 0 8px; transition: background-color .3s var(--ease-out); }
.bm-bar:first-child { border-radius: 0 8px 8px 0; }
.bm-bar.on { background: var(--btn); }
.bm-body { display: flex; flex-direction: column; }
.bm-emoji { display: inline-block; width: 1em; height: 1em; vertical-align: -.125em; }
.bm-method { margin-bottom: 16px; padding: 12px 16px; border-radius: 8px; background: var(--bg-tertiary); }
.bm-method-title { display: flex; align-items: center; gap: 4px; font-size: 16px; line-height: 155%; font-weight: 600; }
.bm-method-name { margin: 2px 0 0; font-size: 14px; line-height: 170%; }
.bm-method-desc { margin: 0; color: var(--gray-2); font-size: 12px; line-height: 170%; }
.bm-field { display: block; border-radius: 8px; background: var(--bg-tertiary); transition: background-color .15s var(--ease-default); }
.bm-field:hover { background: var(--bg-tertiary-hover); }
.bm-field input { width: 100%; height: 44px; padding: 8px 16px; border: 0; outline: 0; background: transparent; color: var(--text-primary); font-size: 16px; line-height: 160%; }
.bm-field input::placeholder { color: var(--gray-2); }
.bm-h2 { margin: 32px 0 0; font-size: 20px; line-height: 140%; font-weight: 700; }
.bm-list { display: flex; flex-direction: column; gap: 6px; margin: 16px 0 0; padding: 0; font-size: 14px; line-height: 170%; }
.bm-list li { display: flex; align-items: center; gap: 6px; }

.bm-quick-field { margin-bottom: 12px; }
.bm-code { margin-top: 16px; }

.bm-next { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); }
.bm-next:hover { background: var(--btn-hover); }
.bm-next:disabled { background: var(--btn-disabled); color: var(--btn-disabled-text); box-shadow: none; cursor: default; }

@media (min-width: 720px) {
  .bm-bars { margin: 0 0 24px; }
  .bm-method { padding: 16px 20px; }
  .bm-method-title { font-size: 18px; }
  .bm-method-name { font-size: 16px; line-height: 160%; }
  .bm-method-desc { font-size: 14px; }
  .bm-field input { height: 52px; padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
  .bm-h2 { margin-top: 40px; font-size: 24px; line-height: 135%; }
  .bm-list { margin-top: 20px; gap: 6px; font-size: 16px; line-height: 160%; }
  .bm-next { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
}
@media (min-width: 1024px) {
  .bm-bars { margin-bottom: 24px; }
}
</style>
