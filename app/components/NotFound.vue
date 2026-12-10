<template>
  <div class="nf">
    <div class="nf-logo-row">
      <div class="nf-logo-in">
        <NuxtLink to="/" class="nf-logo" aria-label="Playerok — на главную" @click="emit('home')"><svg viewBox="0 0 133 32" fill="none" xmlns="http://www.w3.org/2000/svg"><use href="/sprite.svg#icon-logo" /></svg></NuxtLink>
      </div>
    </div>
    <div class="nf-center">
      <div class="nf-wrap">
        <section class="nf-section">
          <div class="nf-img"><img src="/images/icons/Monkey.png" alt="" width="56" height="56" decoding="async" /></div>
          <div class="nf-text">
            <h1 class="nf-title">{{ title }}</h1>
            <p class="nf-sub">{{ subtitle }}</p>
          </div>
        </section>
        <NuxtLink to="/" class="nf-btn" @click="emit('home')">Вернуться на главную</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ title?: string; subtitle?: string }>(), { title: 'Страница не найдена', subtitle: 'Но есть много других' })
const emit = defineEmits<{ (e: 'home'): void }>()
</script>

<style scoped>
/* Same geometry as the original: a full-viewport layer centred behind the header, no footer. */
.nf { position: absolute; inset: 0; z-index: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100vh; height: 100dvh; }
.nf-logo-row { display: block; width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 16px; }
.nf-logo-in { position: relative; z-index: 1; padding: 16px 0; }
.nf-logo { display: inline-flex; color: var(--brand); }
.nf-logo svg { display: block; width: 100px; height: 24px; }
.nf-center { display: flex; flex: 1 1 0%; align-items: center; justify-content: center; width: 100%; }
.nf-wrap { display: flex; flex-direction: column; align-items: center; justify-content: center; row-gap: 24px; width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 16px; }
.nf-section { display: flex; flex-direction: column; align-items: center; justify-content: center; }
.nf-img { position: relative; display: flex; align-items: center; justify-content: center; width: 56px; height: 56px; }
.nf-img img { width: 56px; height: 56px; }
.nf-text { display: flex; flex-direction: column; align-items: center; justify-content: center; margin-top: 12px; }
.nf-title { margin: 0; font-size: 20px; line-height: 140%; font-weight: 700; text-align: center; color: var(--text-primary); }
.nf-sub { margin: 6px 0 0; font-size: 14px; line-height: 170%; text-align: center; color: var(--gray-2); }
.nf-btn { display: flex; align-items: center; justify-content: center; width: 100%; padding: 6px 20px 8px; border-radius: 8px; background: var(--btn); color: #fff; font-size: 16px; line-height: 160%; font-weight: 700; text-align: center; box-shadow: inset 0 -2px 0 var(--btn-shadow); transition: background-color .15s var(--ease-default); -webkit-tap-highlight-color: transparent; }
.nf-section, .nf-btn { --tw-enter-opacity: 0; --tw-enter-translate-y: 4px; animation: enter .3s ease backwards; }
.nf-btn { animation-delay: .06s; }
@media (min-width: 720px) {
  .nf-logo-row { padding: 0 20px; }
  .nf-logo-in { padding: 24px 0; }
  .nf-logo svg { width: 133px; height: 32px; }
  .nf-wrap { row-gap: 32px; padding: 0 20px; }
  .nf-text { margin-top: 16px; }
  .nf-title { font-size: 24px; line-height: 135%; }
  .nf-sub { margin-top: 12px; font-size: 16px; line-height: 160%; }
  .nf-btn { padding: 11px 20px 13px; font-size: 18px; line-height: 155%; }
}
@media (min-width: 1024px) {
  .nf-logo-row { display: none; }
  .nf-btn { width: 449px; }
  .nf-btn:hover { background: var(--btn-hover); }
  .nf-btn:active { background: var(--btn); }
}
</style>
