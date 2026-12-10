<template>
  <AppModal :open="open" :title="title" @close="$emit('close')">
    <section v-for="group in groups" :key="group.restricted ? 'restricted' : 'required'" class="conditions-group">
      <h3>
        <img :src="`/images/seller/${group.restricted ? 'restriction' : 'confirmation'}.png`" alt="" width="32" height="32" />
        {{ group.restricted ? 'Запрещено' : 'Требования' }}
      </h3>
      <label v-for="condition in group.conditions" :key="condition.id" class="condition-row">
        <span class="condition-marker" :class="{ restricted: group.restricted }" aria-hidden="true" />
        <span>{{ condition.description }}</span>
        <input v-model="checked" type="checkbox" :value="condition.id" :disabled="busy" />
      </label>
    </section>
    <p class="condition-caption">Продолжая, вы принимаете <a href="https://playerok.com/terms-of-sale" target="_blank" rel="noopener">Условия продажи</a></p>
    <p v-if="error" class="condition-error" role="alert">{{ error }}</p>
    <template #footer>
      <button type="button" class="btn btn-primary condition-accept" :disabled="!allChecked || busy" @click="$emit('accept')">
        {{ title === 'Условия продажи' ? 'Я принимаю' : 'Принять' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
interface Condition { id: string; description: string; iconType?: string }
const props = defineProps<{ open: boolean; title: string; conditions: Condition[]; busy?: boolean; error?: string }>()
defineEmits<{ close: []; accept: [] }>()
const checked = ref<string[]>([])
const groups = computed(() => [false, true].map(restricted => ({
  restricted,
  conditions: props.conditions.filter(item => (item.iconType === 'RESTRICTION') === restricted),
})).filter(group => group.conditions.length))
const allChecked = computed(() => props.conditions.every(item => checked.value.includes(item.id)))
watch(() => [props.open, props.title], () => { checked.value = [] })
</script>

<style scoped>
.conditions-group { display: grid; gap: 16px; padding: 20px; border-radius: 8px; background: var(--gray-5); }
.conditions-group h3 { display: flex; align-items: center; gap: 12px; margin-bottom: 4px; font-size: 24px; line-height: 1.35; }
.condition-row { display: grid; grid-template-columns: 8px minmax(0, 1fr) 22px; align-items: center; gap: 12px; font-size: 14px; line-height: 1.35; cursor: pointer; }
.condition-marker { width: 8px; height: 8px; border-radius: 50%; background: var(--green); }
.condition-marker.restricted { background: var(--red); }
.condition-row input { width: 20px; height: 20px; margin: 0; accent-color: var(--btn); cursor: pointer; }
.condition-caption { color: var(--gray-2); font-size: 12px; }
.condition-caption a { color: var(--brand); }
.condition-error { color: var(--red); }
.condition-accept { width: 100%; }
</style>
