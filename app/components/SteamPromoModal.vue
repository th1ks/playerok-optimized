<template>
  <AppModal :open="open" title="Активация промокода" @close="!busy && (open = false)">
    <form :id="formId" class="promo-form" @submit.prevent="activate">
      <label class="fi">
        <input class="fi-input" :class="{ invalid: rejected }" :value="input" placeholder="Промокод"
          :aria-invalid="rejected" :aria-describedby="error ? formId + '-error' : undefined"
          autocomplete="off" spellcheck="false" :disabled="busy" @input="changeInput" />
        <span class="fi-label">Промокод</span>
      </label>
      <p v-if="error" :id="formId + '-error'" class="promo-error" role="alert">{{ error }}</p>
    </form>
    <template #footer>
      <button :form="formId" type="submit" class="btn btn-primary promo-submit" :disabled="!canActivate" :aria-busy="busy">
        {{ busy ? 'Проверяем…' : 'Активировать' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
const open = defineModel<boolean>('open', { required: true })
const code = defineModel<string>('code', { required: true })
const formId = useId()
const input = ref('')
const error = ref('')
const rejected = ref(false)
const busy = ref(false)
const value = computed(() => input.value.trim())
const canActivate = computed(() => !!value.value && value.value !== code.value && !busy.value && !rejected.value)

function changeInput(event: Event) {
  const field = event.target as HTMLInputElement
  field.value = field.value.toUpperCase().slice(0, 16)
  input.value = field.value
  error.value = ''
  rejected.value = false
}

async function activate() {
  if (!canActivate.value) return
  const promoCode = value.value
  busy.value = true
  error.value = ''
  try {
    await $fetch('/api/quick-deal/top-up', { method: 'POST', body: { action: 'promo', promoCode }, retry: 0 })
    code.value = promoCode
    open.value = false
  } catch (cause) {
    const response = cause as { statusCode?: number; data?: { message?: string; statusMessage?: string } }
    rejected.value = response.statusCode === 422
    error.value = response.statusCode === 429 ? 'Слишком много попыток. Попробуйте чуть позже' :
      response.data?.message || 'Не удалось проверить промокод'
  } finally {
    busy.value = false
  }
}

watch(open, (shown) => {
  if (!shown) return
  input.value = code.value
  error.value = ''
  rejected.value = false
})
</script>

<style scoped>
.promo-form { display: grid; gap: 8px; }
.promo-form .fi-input.invalid { box-shadow: inset 0 0 0 2px var(--red); }
.promo-error { margin: 0; color: var(--red); font-size: 14px; line-height: 20px; }
.promo-submit { width: 100%; }
</style>
