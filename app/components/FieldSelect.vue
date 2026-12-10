<template>
  <div ref="root" class="fi float fsel" :class="{ open }">
    <button type="button" class="fi-trigger" role="combobox" aria-haspopup="listbox" :aria-expanded="open" @click="toggle" @keydown="onKey">
      <span class="fsel-value">{{ display(modelValue) }}</span>
      <Icon name="arrow-down-circle" :size="24" class="fsel-chev" />
    </button>
    <span class="fi-label"><span>{{ label }}</span></span>
    <Transition name="t-pop">
      <div v-if="open" ref="pop" class="fsel-pop" role="listbox" :aria-label="label">
        <button v-for="(o, i) in options" :key="o" type="button" role="option" class="fsel-opt" :class="{ on: o === modelValue, hi: i === hi }" :aria-selected="o === modelValue" @click="pick(o)" @pointermove="hi = i">
          <span class="fsel-opt-text">{{ display(o) }}</span>
          <Icon v-if="o === modelValue" name="check" :size="24" class="fsel-check" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ modelValue: string; options: string[]; label: string; format?: (v: string) => string }>(), { format: undefined })
const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()
const open = ref(false)
const hi = ref(-1)
const root = ref<HTMLElement | null>(null)
const pop = ref<HTMLElement | null>(null)

function display(v: string) { return props.format ? props.format(v) : v }
function toggle() { open.value ? close() : show() }
function show() {
  open.value = true
  hi.value = Math.max(0, props.options.indexOf(props.modelValue))
  nextTick(() => (pop.value?.children[hi.value] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' }))
}
function close() { open.value = false }
function pick(o: string) { emit('update:modelValue', o); close() }
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') { if (open.value) { e.stopPropagation(); close() } return }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) { show(); return }
    const n = props.options.length
    hi.value = (hi.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
    ;(pop.value?.children[hi.value] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' })
  } else if (e.key === 'Enter' && open.value && hi.value >= 0) {
    e.preventDefault(); pick(props.options[hi.value]!)
  }
}
function onDoc(e: PointerEvent) { if (open.value && !root.value?.contains(e.target as Node)) close() }
onMounted(() => document.addEventListener('pointerdown', onDoc))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDoc))
</script>

<style scoped>
.fsel { position: relative; }
.fsel.open { z-index: 2; }
.fi-trigger { align-items: center; justify-content: space-between; gap: 4px; cursor: pointer; text-align: left; font-weight: 700; }
.fsel-value { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; pointer-events: none; }
.fsel-chev { margin-top: -18px; color: var(--text-placeholder); transition: transform .2s var(--ease-out); }
.fsel.open .fsel-chev { transform: rotate(180deg); }
.fsel-pop { position: absolute; z-index: 40; top: calc(100% + 4px); left: 0; right: 0; max-height: 222px; overflow-x: hidden; overflow-y: auto; border-radius: 8px; background: var(--pop-bg); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 0 3px rgba(0, 0, 0, .03), 0 0 56px rgba(0, 0, 0, .08), 0 12px 32px rgba(0, 0, 0, .28); transform-origin: top center; overscroll-behavior: contain; }
.fsel-opt { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; height: 44px; padding: 12px; font-size: 14px; line-height: 20px; font-weight: 700; color: var(--text-primary); text-align: left; transition: background-color .2s var(--ease-out), color .2s var(--ease-out); }
.fsel-opt.hi, .fsel-opt:hover { background: var(--bg-secondary); }
.fsel-opt.on { color: var(--brand); }
.fsel-opt-text { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.fsel-check { color: var(--brand); }
@media (min-width: 720px) { .fsel-chev { margin-top: -16px; } }
</style>
