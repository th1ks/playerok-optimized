<template>
  <div class="payment-footer">
    <div class="payment-total">
      <strong>{{ amount }}</strong>
      <span><img src="/images/emojis/ShoppingCart.png" width="20" height="20" alt="" />{{ caption }}</span>
    </div>
    <button type="submit" :form="form" class="payment-submit" :disabled="busy || disabled" :aria-busy="busy">
      <span v-if="busy" class="skeleton skeleton-action" aria-hidden="true" />
      <span :class="{ 'sr-only': busy }">{{ action }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  amount: string
  caption: string
  form: string
  action?: string
  busy?: boolean
  disabled?: boolean
}>(), { action: 'Перейти к оплате' })
</script>

<style scoped>
.payment-footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.payment-total { display: flex; flex-direction: column; min-width: 0; }
.payment-total strong { font-size: 20px; line-height: 140%; white-space: nowrap; }
.payment-total span { display: flex; align-items: center; gap: 4px; color: var(--gray-2); font-size: 14px; line-height: 170%; }
.payment-total img { flex: none; width: 1em; height: 1em; }
.payment-submit { display: flex; align-items: center; justify-content: center; flex: 1; max-width: 322px; min-height: 40px; padding: 6px 12px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); }
.payment-submit:hover { background: var(--btn-hover); }
.payment-submit:disabled { background: var(--btn-disabled); color: var(--btn-disabled-text); box-shadow: none; cursor: default; }
@media (min-width: 720px) {
  .payment-total strong { font-size: 24px; line-height: 135%; }
  .payment-total span { font-size: 16px; line-height: 160%; }
  .payment-submit { min-height: 52px; padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
}
</style>
