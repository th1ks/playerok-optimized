<template>
  <span v-if="count && count > 0" class="chat-nav-badge">
    <span aria-hidden="true">{{ count > 99 ? '99+' : count }}</span>
    <span class="sr-only">Непрочитанных чатов {{ count }}</span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ count?: number }>()
</script>

<style scoped>
.chat-nav-badge { position: absolute; top: -4px; left: 62%; display: grid; place-items: center; min-width: 20px; height: 20px; padding-inline: 3px; border: 2px solid var(--bg-primary); border-radius: 999px; background: var(--btn); color: #fff; font-size: 11px; font-weight: 700; line-height: 1; pointer-events: none; }
@media (min-width: 1024px) { .chat-nav-badge { top: -5px; min-width: 24px; height: 24px; padding-inline: 4px; font-size: 13px; } }
</style>
