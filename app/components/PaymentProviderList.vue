<template>
  <ul class="payment-providers" role="radiogroup" :aria-label="label">
    <li v-for="option in options" :key="option.id">
      <label class="payment-provider">
        <img v-if="showIcons" :src="option.icon || icons[option.id] || icons.LOCAL" alt="" width="32" height="32" />
        <span class="payment-provider-name">
          {{ option.name }}
          <small v-if="option.detail">{{ option.detail }}</small>
        </span>
        <input v-model="selected" type="radio" :name="name" :value="option.id" :disabled="disabled || option.disabled" class="sr-only"
          @click="clearSelection($event, option.id)" />
        <span class="payment-radio" :class="{ on: selected === option.id }" aria-hidden="true">
          <Icon v-if="selected === option.id" name="check" :size="24" />
        </span>
      </label>
    </li>
  </ul>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  options: { id: string; name: string; detail?: string; disabled?: boolean; icon?: string }[]
  name: string
  disabled?: boolean
  label?: string
  showIcons?: boolean
  clearable?: boolean
}>(), { label: 'Способ оплаты', showIcons: true })
const selected = defineModel<string>({ required: true })
function clearSelection(event: MouseEvent, id: string) {
  if (!props.clearable || selected.value !== id) return
  event.preventDefault()
  selected.value = ''
}
const icons: Record<string, string> = {
  LOCAL: '/images/icons/Wallet.png',
  SBP: '/images/icons/SBP.svg',
  BANK_CARD_RU: '/images/icons/card-ru.svg',
  BANK_CARD: '/images/icons/card.png',
  BANK_CARD_BY: '/images/icons/card-by.svg',
  CRYPTO: '/images/icons/Cryptocurrency.svg',
}
</script>

<style scoped>
.payment-providers { --payment-gutter: 16px; margin: 0 calc(-1 * var(--payment-gutter)); padding: 0; }
.payment-provider { display: flex; align-items: center; min-height: 56px; padding: 0 var(--payment-gutter); cursor: pointer; }
.payment-provider img { width: 28px; height: 28px; margin-right: 12px; object-fit: contain; }
.payment-provider-name { flex: 1; min-width: 0; padding-right: 16px; font-size: 16px; line-height: 155%; }
.payment-provider-name small { display: block; color: var(--text-secondary); font-size: 13px; }
.payment-providers li + li .payment-provider { margin: 0 var(--payment-gutter); padding: 0; border-top: 1px solid var(--border-tertiary); }
.payment-provider:has(input:disabled) { cursor: default; opacity: .6; }
.payment-radio { display: grid; place-items: center; flex-shrink: 0; width: 28px; height: 28px; border-radius: 50%; background: var(--gray-4); color: #fff; transition: background-color .15s var(--ease-default); }
.payment-radio.on { background: var(--btn); }
input:focus-visible + .payment-radio { outline: 2px solid var(--brand); outline-offset: 3px; }
@media (min-width: 720px) {
  .payment-providers { --payment-gutter: 20px; }
  .payment-provider { min-height: 64px; }
  .payment-provider img { width: 32px; height: 32px; margin-right: 16px; }
  .payment-provider-name { padding-right: 20px; font-size: 18px; }
  .payment-radio { width: 32px; height: 32px; }
}
@media (min-width: 1024px) { .payment-providers { --payment-gutter: 32px; } }
</style>
