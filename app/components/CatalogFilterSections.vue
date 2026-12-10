<template>
  <div class="cfs">
    <!-- obtaining type: radio rows -->
    <div v-if="has('obtaining') && obtainingTypes.length" class="cfs-rows" role="radiogroup" aria-label="Получение">
      <label v-for="t in obtainingTypes" :key="t.id" class="cfs-row">
        <span class="cfs-row-text">
          <span class="cfs-row-name">{{ t.name }}</span>
          <span v-if="t.description" class="cfs-row-desc">{{ t.description }}</span>
        </span>
        <button type="button" role="radio" class="cfs-radio" :class="{ on: draft.obtainingTypeId === t.id }" :aria-checked="draft.obtainingTypeId === t.id" @click="draft.obtainingTypeId = draft.obtainingTypeId === t.id ? '' : t.id">
          <Icon v-if="draft.obtainingTypeId === t.id" name="check" size="100%" />
        </button>
      </label>
    </div>

    <!-- option groups -->
    <template v-for="g in shownGroups" :key="g.field">
      <div v-if="g.type === 'RANGE'" class="cfs-sec">
        <span v-if="labels" class="cfs-label">{{ g.name }}</span>
        <div class="cfs-range">
          <label class="cfs-num"><input v-model.number="rangeOf(g.field).min" type="number" inputmode="numeric" :placeholder="'От' + (g.limit?.min != null ? ' ' + g.limit.min : '')" /></label>
          <span class="cfs-dash">—</span>
          <label class="cfs-num"><input v-model.number="rangeOf(g.field).max" type="number" inputmode="numeric" :placeholder="'До' + (g.limit?.max != null ? ' ' + g.limit.max : '')" /></label>
        </div>
      </div>
      <div v-else class="cfs-sec">
        <span v-if="labels" class="cfs-label">{{ g.name }}</span>
        <div class="cfs-toggles">
          <button v-for="o in g.options" :key="o.id" type="button" class="cfs-toggle" :class="{ on: isOn(g.field, o.value) }" :aria-pressed="isOn(g.field, o.value)" @click="toggle(g, o.value)">{{ o.label }}</button>
        </div>
      </div>
    </template>

    <!-- price -->
    <div v-if="has('price')" class="cfs-sec">
      <span v-if="labels" class="cfs-label">Цена</span>
      <div class="cfs-range">
        <label class="cfs-num"><input v-model.number="draft.price.min" type="number" inputmode="numeric" placeholder="От" /><span class="cfs-suffix">₽</span></label>
        <span class="cfs-dash">—</span>
        <label class="cfs-num"><input v-model.number="draft.price.max" type="number" inputmode="numeric" placeholder="До" /><span class="cfs-suffix">₽</span></label>
      </div>
    </div>

    <!-- switches -->
    <div v-if="has('switches')" class="cfs-rows">
      <label class="cfs-row cfs-row-sw">
        <span class="cfs-row-inline"><span class="cfs-sale">-%</span><span class="cfs-row-sm">По скидке</span></span>
        <UiSwitch v-model="draft.hasDiscount" />
      </label>
      <label class="cfs-row cfs-row-sw">
        <span class="cfs-row-inline"><Icon name="star" :size="24" class="c-brand" /><span class="cfs-row-sm">С отзывами</span></span>
        <UiSwitch v-model="draft.hasTestimonials" />
      </label>
      <label v-if="hasOfficial" class="cfs-row cfs-row-sw">
        <span class="cfs-row-inline"><Icon name="verified-rounded" :size="24" class="c-brand" /><span class="cfs-row-sm">Официально от Playerok</span></span>
        <UiSwitch v-model="draft.onlyOfficial" />
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { FilterGroup, FilterDraft } from '~/utils/catalogFilters'

/** `sections`: 'obtaining' | 'group:<field>' | 'groups' | 'price' | 'switches'. The draft is edited in place. */
const props = withDefaults(defineProps<{ draft: FilterDraft; sections: string[]; groups: FilterGroup[]; obtainingTypes: Array<{ id: string; name: string; description?: string }>; hasOfficial?: boolean; labels?: boolean }>(), { hasOfficial: true, labels: true })

function has(s: string) { return props.sections.includes(s) }
const shownGroups = computed(() => props.groups.filter((g) => has('groups') || has('group:' + g.field)))
function isOn(field: string, value: string) { return (props.draft.attrs[field] || []).includes(value) }
function toggle(g: FilterGroup, value: string) {
  const cur = props.draft.attrs[g.field] || []
  const on = cur.includes(value)
  props.draft.attrs[g.field] = g.multiple || g.type === 'SELECTOR' ? (on ? cur.filter((v) => v !== value) : [...cur, value]) : (on ? [] : [value])
}
function rangeOf(field: string) {
  if (!props.draft.ranges[field]) props.draft.ranges[field] = { min: null, max: null }
  return props.draft.ranges[field]!
}
</script>

<style scoped>
.cfs { display: flex; flex-direction: column; gap: 20px; }
.cfs-sec { display: flex; flex-direction: column; gap: 10px; }
.cfs-label { font-size: 12px; line-height: 18px; color: var(--text-tertiary); }
.cfs-rows { display: flex; flex-direction: column; }
.cfs-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; cursor: pointer; }
.cfs-row + .cfs-row { border-top: 1px solid var(--border-tertiary); }
.cfs-row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cfs-row-name { font-size: 16px; line-height: 24px; }
.cfs-row-desc { font-size: 12px; line-height: 18px; color: var(--text-tertiary); }
.cfs-row-inline { display: flex; align-items: center; gap: 12px; }
.cfs-row-sm { font-size: 14px; line-height: 20px; }
.cfs-sale { display: flex; flex-shrink: 0; align-items: center; padding: 0 6px; border-radius: 8px; background: var(--red); color: #fff; font-size: 14px; line-height: 24px; font-weight: 700; }
.cfs-radio { display: grid; place-items: center; flex-shrink: 0; width: 24px; height: 24px; padding: 2px; border-radius: 50%; background: var(--bg-tertiary); color: #fff; transition: background-color .15s var(--ease-default); }
.cfs-radio:hover { background: var(--bg-tertiary-hover); }
.cfs-radio.on { background: var(--btn); }
.cfs-radio.on:hover { background: var(--btn-hover); }
.cfs-toggles { display: flex; flex-wrap: wrap; gap: 8px; }
.cfs-toggle { display: inline-flex; align-items: center; justify-content: center; height: 36px; padding: 8px 16px; border-radius: 999px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 14px; line-height: 20px; font-weight: 500; white-space: nowrap; transition: background-color .15s var(--ease-default), color .15s var(--ease-default); }
.cfs-toggle:hover { background: var(--bg-tertiary-hover); }
.cfs-toggle.on { background: var(--btn); color: #fff; }
.cfs-range { display: flex; flex: 1; align-items: center; }
.cfs-dash { flex-shrink: 0; margin: 0 16px; color: var(--text-primary); }
.cfs-num { position: relative; flex: 1; min-width: 0; }
.cfs-num input { width: 100%; height: 40px; padding: 8px 32px 8px 12px; border: 0; outline: 0; border-radius: 10px; background: var(--bg-tertiary); color: var(--text-primary); font-size: 16px; box-shadow: inset 0 0 0 2px transparent; transition: box-shadow .2s var(--ease-out); -moz-appearance: textfield; }
.cfs-num input::-webkit-outer-spin-button, .cfs-num input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.cfs-num input::placeholder { color: var(--text-placeholder); }
.cfs-num input:hover, .cfs-num input:focus-visible { box-shadow: inset 0 0 0 2px var(--brand); }
.cfs-suffix { position: absolute; top: 50%; right: 12px; transform: translateY(-50%); font-size: 16px; font-weight: 600; pointer-events: none; }
@media (min-width: 720px) {
  .cfs { gap: 24px; }
  .cfs-sec { gap: 12px; }
  .cfs-label { font-size: 14px; line-height: 20px; }
  .cfs-row-name { font-size: 18px; line-height: 28px; }
  .cfs-row-desc { font-size: 14px; line-height: 20px; }
  .cfs-radio { width: 32px; height: 32px; padding: 4px; }
  .cfs-toggles { gap: 12px; }
  .cfs-toggle { height: 44px; padding: 10px 20px; font-size: 16px; line-height: 24px; }
  .cfs-dash { margin: 0 20px; }
  .cfs-num input { height: 52px; padding: 12px 52px 12px 12px; border-radius: 12px; font-size: 18px; }
}
</style>
