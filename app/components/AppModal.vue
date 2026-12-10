<template>
  <Teleport to="body">
    <Transition name="md" :duration="250">
      <div v-if="open" class="md" role="dialog" aria-modal="true" :aria-label="title">
        <div class="md-overlay" @click="emit('close')" />
        <div class="md-panel" :class="{ wide, full, fullscreen, compact }">
          <div v-if="title || back || resettable" class="md-head">
            <button v-if="resettable" type="button" class="md-reset" @click="emit('reset')">Сбросить</button>
            <button v-if="back" type="button" class="md-back" aria-label="Назад" @click="emit('back')"><Icon name="arrow-left" :size="24" /></button>
            <h2 class="md-title">{{ title }}</h2>
          </div>
          <slot name="top" />
          <div class="md-body">
            <slot />
          </div>
          <div v-if="$slots.footer" class="md-foot">
            <slot name="footer" />
          </div>
          <button type="button" class="md-close" aria-label="Закрыть" @click="emit('close')"><Icon name="close-thin" size="100%" /></button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
/** Dialog as on the original: centred 600px card from 1024px, bottom sheet below. */
const props = withDefaults(defineProps<{ open: boolean; title: string; resettable?: boolean; back?: boolean; wide?: boolean; full?: boolean; fullscreen?: boolean; compact?: boolean }>(), { resettable: false, back: false, wide: false, full: false, fullscreen: false, compact: false })
const emit = defineEmits<{ (e: 'close'): void; (e: 'reset'): void; (e: 'back'): void }>()
const { lock, unlock } = useBodyLock()

function onKey(e: KeyboardEvent) { if (e.key === 'Escape') emit('close') }
watch(() => props.open, (v) => {
  if (!import.meta.client) return
  if (v) { lock(); document.addEventListener('keydown', onKey) } else { unlock(); document.removeEventListener('keydown', onKey) }
}, { immediate: true })
onBeforeUnmount(() => { if (import.meta.client) document.removeEventListener('keydown', onKey) })
</script>

<style scoped>
.md { position: fixed; inset: 0; z-index: 1300; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.md-overlay { position: absolute; inset: 0; background: #000; opacity: .6; transition: opacity .25s ease; }
.md-panel { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; width: 100%; max-height: calc(100% - 24px); padding: 20px 16px; border-radius: 16px 16px 0 0; background: var(--bg-primary); color: var(--text-primary); transition: transform .25s var(--ease-out), opacity .25s ease; }
.md-head { position: relative; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; min-height: 32px; margin-bottom: 20px; }
.md-reset { position: absolute; left: 0; height: 32px; color: var(--brand); font-size: 14px; line-height: 20px; font-weight: 500; transition: color .2s var(--ease-out); }
.md-reset:hover { color: var(--brand-hover); }
.md-back { position: absolute; left: 0; display: grid; place-items: center; width: 24px; height: 24px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.md-back:hover { color: var(--brand); }
.md-title { margin: 0; padding: 0 72px; font-size: 16px; line-height: 24px; font-weight: 700; text-align: center; }
.md-body { flex: 1 1 auto; display: flex; flex-direction: column; gap: 20px; margin: 0 -16px; padding: 0 16px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--gray-4) transparent; }
.md-foot { flex: 0 0 auto; padding-top: 16px; }
.md-close { position: absolute; top: 24px; right: 16px; width: 24px; height: 24px; color: var(--text-primary); transition: color .15s var(--ease-default); }
.md-close:hover { color: var(--text-secondary); }

/* full: whole screen below 1024 (auth code dialog) */
.md-panel.full { top: 0; max-height: none; border-radius: 0; }

/* enter / leave: sheet slides up on phones, card fades in on desktop */
.md-enter-from .md-overlay, .md-leave-to .md-overlay { opacity: 0; }
.md-enter-from .md-panel, .md-leave-to .md-panel { transform: translateY(100%); }

@media (min-width: 720px) {
  .md-panel { padding: 24px 20px; }
  .md-head { margin-bottom: 28px; }
  .md-reset { font-size: 16px; line-height: 24px; }
  .md-title { font-size: 18px; line-height: 28px; }
  .md-body { gap: 24px; margin: 0 -20px; padding: 0 20px; }
  .md-foot { padding-top: 28px; }
  .md-close { top: 24px; right: 20px; width: 32px; height: 32px; }
}
@media (min-width: 1024px) {
  .md-panel, .md-panel.full { position: relative; top: auto; left: auto; right: auto; bottom: auto; max-width: 600px; max-height: calc(100% - 120px); padding: 32px; border-radius: 16px; }
  .md-head { margin-bottom: 32px; }
  .md-body { margin: 0 -32px; padding: 0 32px; }
  .md-foot { padding-top: 32px; }
  .md-close { top: 28px; right: 32px; }
  .md-enter-from .md-panel, .md-leave-to .md-panel { transform: none; opacity: 0; }
}
@media (min-width: 1440px) { .md-panel { max-height: calc(100% - 160px); } }
.md-panel.fullscreen { position: absolute; inset: 0; width: 100%; max-width: none; max-height: none; border-radius: 0; }
.md-panel.compact { position: relative; inset: auto; width: min(520px, calc(100% - 32px)); max-height: calc(100% - 32px); padding: 16px; border-radius: 16px; }
.md-panel.compact .md-head { margin-bottom: 12px; }
.md-panel.compact .md-title { padding-inline: 32px; }
.md-panel.compact .md-body { margin: 0; padding: 0; }
.md-panel.compact .md-close { top: 20px; right: 16px; width: 24px; height: 24px; }
.md-enter-from .md-panel.compact, .md-leave-to .md-panel.compact { transform: scale(.97); opacity: 0; }
</style>
