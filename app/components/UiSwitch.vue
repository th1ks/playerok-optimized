<template>
  <button type="button" role="switch" class="sw" :class="{ on: modelValue }" :aria-checked="modelValue" @click="emit('update:modelValue', !modelValue)">
    <span class="sw-thumb" />
  </button>
</template>

<script setup lang="ts">
defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void }>()
</script>

<style scoped>
.sw { position: relative; flex-shrink: 0; width: 48px; height: 28px; border-radius: 999px; background: var(--gray-4); transition: background-color .2s var(--ease-default); }
.sw:hover { background: var(--gray-3); }
.sw.on { background: var(--btn); }
.sw.on:hover { background: var(--btn-hover); }
.sw-thumb { position: absolute; top: 2px; left: 2px; width: 24px; height: 24px; border-radius: 50%; background: #fff; transition: transform .2s var(--ease-default); }
.sw.on .sw-thumb { transform: translateX(20px); }
@media (min-width: 720px) {
  .sw { width: 56px; height: 32px; }
  .sw-thumb { width: 28px; height: 28px; }
  .sw.on .sw-thumb { transform: translateX(24px); }
}
</style>
