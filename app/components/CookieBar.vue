<template>
  <Transition name="cb">
    <div v-if="show" class="cookie" role="dialog" aria-label="Cookie">
      <span class="t-sm">Мы используем cookie-файлы, чтобы улучшить работу сайта. <NuxtLink to="/privacy" class="c-brand">Подробнее</NuxtLink></span>
      <button type="button" class="cookie-ok" @click="accept">ОК</button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
const show = ref(false)
onMounted(() => { try { show.value = localStorage.getItem('pl_cookie_ok') !== '1' } catch { show.value = true } })
function accept() { show.value = false; try { localStorage.setItem('pl_cookie_ok', '1') } catch {} }
</script>

<style scoped>
.cookie { position: fixed; left: 50%; bottom: 84px; transform: translateX(-50%); z-index: 45; display: flex; align-items: center; gap: 16px; width: max-content; max-width: calc(100% - 16px); font-size: 14px; line-height: 20px; padding: 12px 12px 12px 20px; border-radius: 16px; background: var(--bg-tertiary); box-shadow: var(--shadow-pop); }
.cookie-ok { height: 36px; padding: 0 16px; border-radius: 10px; background: var(--btn); color: #fff; font-weight: 600; font-size: 14px; }
.cb-enter-active, .cb-leave-active { transition: opacity .3s var(--ease-out), transform .3s var(--ease-out); }
.cb-enter-from, .cb-leave-to { opacity: 0; transform: translate(-50%, 10px); }
@media (min-width: 1024px) { .cookie { bottom: 24px; } }
</style>
