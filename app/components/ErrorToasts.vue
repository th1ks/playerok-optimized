<template>
  <Teleport to="body">
    <TransitionGroup name="toast" tag="div" class="toast-stack">
      <div v-for="toast in toasts" :key="toast.id" class="toast-error" role="alert">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fill-rule="evenodd" d="M10 1.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 4c.5 0 .85.35.85.85v4.3a.85.85 0 1 1-1.7 0v-4.3c0-.5.35-.85.85-.85Zm0 7.3a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" />
        </svg>
        <span>{{ toast.message }}</span>
        <button type="button" aria-label="Закрыть уведомление" @click="close(toast.id)"><Icon name="close" :size="18" /></button>
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<script setup lang="ts">
const { toasts, close } = useErrorToast()
</script>

<style scoped>
.toast-stack { position: fixed; z-index: 2100; top: 24px; left: 50%; display: grid; width: min(384px, calc(100vw - 32px)); gap: 8px; transform: translateX(-50%); pointer-events: none; }
.toast-error { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 8px; border-radius: 8px; padding: 16px; background: var(--red-badge); color: #fff; box-shadow: 0 10px 15px -3px #0003, 0 4px 6px -4px #0003; font-size: 14px; pointer-events: auto; overflow-wrap: anywhere; }
.toast-error button { display: grid; place-items: center; }
.toast-enter-active, .toast-leave-active, .toast-move { transition: transform .2s ease, opacity .2s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-12px); }
@media (prefers-reduced-motion: reduce) { .toast-enter-active, .toast-leave-active, .toast-move { transition: none; } }
</style>
