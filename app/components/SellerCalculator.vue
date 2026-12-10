<template>
  <section class="seller-calculator container" :aria-labelledby="`${id}-heading`">
    <div class="calculator-panel">
      <div class="calculator-content">
        <div class="calculator-heading">
          <h2 :id="`${id}-heading`">Сколько вы получите?</h2>
          <p>Узнайте, сколько средств поступит на ваш баланс после успешной сделки</p>
        </div>

        <div class="calculator-fields">
          <div v-for="field in fields" :key="field.key">
            <label class="calculator-field">
              <span>{{ field.label }}</span>
              <input
                :id="`${id}-${field.key}`"
                :value="editing === field.key ? draft : formatValue(field, amounts[field.key])"
                :aria-describedby="`${id}-${field.key}-bounds`"
                type="text"
                inputmode="numeric"
                @focus="beginEdit(field, $event)"
                @input="editValue(field, $event)"
                @blur="finishEdit(field)"
                @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
              />
            </label>
            <div class="calculator-slider">
              <input
                :value="sliderValue(field)"
                :min="field.min"
                :max="field.max"
                :step="field.step"
                :aria-label="`${field.label}, ползунок`"
                :aria-valuetext="formatValue(field, sliderValue(field))"
                :style="{ '--slider-fill': `${100 * (sliderValue(field) - field.min) / (field.max - field.min)}%` }"
                type="range"
                @input="amounts[field.key] = ($event.target as HTMLInputElement).valueAsNumber"
              />
              <div :id="`${id}-${field.key}-bounds`" class="calculator-bounds">
                <span>от {{ formatValue(field, field.min) }}</span>
                <span>до {{ formatValue(field, field.max) }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="calculator-result">
          <div class="calculator-summary">
            <fieldset class="calculator-commission">
              <legend class="sr-only">Комиссия за продажу</legend>
              <label v-for="rate in rates" :key="rate" :class="{ premium: rate === 20 }">
                <input v-model="commission" :name="`${id}-commission`" :value="rate" type="radio" class="sr-only" />
                <span>{{ rate }}%</span>
              </label>
            </fieldset>
            <div class="calculator-payout">
              <span>Вы получите</span>
              <output
                :for="`${id}-price ${id}-sales`"
                :aria-label="`Вы получите ${money.format(payout)}`"
              >{{ money.format(payout) }}</output>
            </div>
          </div>
          <NuxtLink :to="sellUrl" class="btn btn-primary calculator-cta">Выставить товар</NuxtLink>
        </div>
      </div>

      <div class="calculator-art">
        <div class="calculator-scene">
          <div class="calculator-pattern" aria-hidden="true" />
          <picture class="calculator-rocket">
            <source media="(min-width: 1280px)" srcset="/images/seller/calculator/rocket-1920.webp" />
            <source media="(min-width: 1024px)" srcset="/images/seller/calculator/rocket-1024.webp" />
            <source media="(min-width: 720px)" srcset="/images/seller/calculator/rocket-720.webp" />
            <img src="/images/seller/calculator/rocket-360.webp" alt="" loading="lazy" decoding="async" />
          </picture>
          <picture class="calculator-premium-label">
            <source media="(min-width: 1280px)" srcset="/images/seller/calculator/button-1920.webp" />
            <source media="(min-width: 1024px)" srcset="/images/seller/calculator/button-1024.webp" />
            <source media="(min-width: 720px)" srcset="/images/seller/calculator/button-720.webp" />
            <img src="/images/seller/calculator/button-360.webp" alt="Выставляй с Премиум" loading="lazy" decoding="async" />
          </picture>
          <ul class="calculator-benefits" aria-label="Преимущества Премиума">
            <li v-for="benefit in benefits" :key="benefit.title" class="calculator-benefit">
              <span class="calculator-benefit-icon"><Icon :name="benefit.icon" :size="20" /></span>
              <div>
                <div class="calculator-benefit-heading">
                  {{ benefit.title }}
                  <span v-if="benefit.new" class="calculator-badge">НОВОЕ</span>
                </div>
                <p>{{ benefit.description }}</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ sellUrl: string }>()

const id = useId()
const fields = [
  { key: 'price', label: 'Цена товара', min: 100, max: 100_000, step: 100 },
  { key: 'sales', label: 'Количество продаж', min: 1, max: 1_000, step: 1 },
] as const
type Field = typeof fields[number]

const rates = [10, 20] as const
const commission = ref<typeof rates[number]>(10)
const amounts = reactive({ price: 900, sales: 80 })
const editing = ref<Field['key']>()
const draft = ref('')
const number = new Intl.NumberFormat('ru-RU')
const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
})

const payout = computed(() => Math.floor(amounts.price * (100 - commission.value) / 100) * amounts.sales)

const benefits = [
  { icon: 'arrow-top-circle', title: 'Тебя видят первым', description: 'Товар в начале списка на главной и в категории' },
  { icon: 'bar-chart-square', title: 'Реклама на весь интернет', description: 'Товар видят те, кто ищет в Google и Яндексе' },
  { icon: 'refresh-circle', title: 'Оставлять в продаже', description: 'После продажи товар возвращается в каталог на прежнем тарифе', new: true },
]

function formatValue(field: Field, value: number) {
  return field.key === 'price' ? money.format(value) : number.format(value)
}

function sliderValue(field: Field) {
  return field.min + Math.round((amounts[field.key] - field.min) / field.step) * field.step
}

function beginEdit(field: Field, event: FocusEvent) {
  editing.value = field.key
  draft.value = String(amounts[field.key])
  const input = event.target as HTMLInputElement
  nextTick(() => input.select())
}

function editValue(field: Field, event: Event) {
  const input = event.target as HTMLInputElement
  draft.value = input.value.replace(/[^\d-]/g, '').replace(/(?!^)-/g, '')
  if (input.value !== draft.value) input.value = draft.value
  const value = Number(draft.value)
  if (draft.value && !Number.isNaN(value)) {
    amounts[field.key] = Math.min(field.max, Math.max(field.min, value))
  }
}

function finishEdit(field: Field) {
  if (!draft.value || draft.value === '-') amounts[field.key] = field.min
  editing.value = undefined
}
</script>

<style scoped>
.seller-calculator {
  --calculator-panel: #282933;
  --calculator-section: var(--calculator-panel);
  --calculator-text: #f6f6f7;
  --calculator-muted: #b6becd;
  --calculator-track: #515a69;
  --calculator-rate: #63c78e;
  --calculator-rate-ink: #053118;
  --calculator-premium: #a1a4af;
  --calculator-premium-ink: #1a1c22;
  --pattern-small: url('/images/seller/calculator/pattern-dark-360.svg');
  --pattern-medium: url('/images/seller/calculator/pattern-dark-720.svg');
  --pattern-large: url('/images/seller/calculator/pattern-dark-1024.svg');
  --pattern-wide: url('/images/seller/calculator/pattern-dark-1920.svg');
  overflow: hidden;
  padding: 32px 0 0;
  border-radius: 16px;
  background: var(--calculator-section);
  color: var(--calculator-text);
}

html.light .seller-calculator {
  --calculator-panel: #e7eeff;
  --calculator-section: var(--bg-secondary);
  --calculator-text: #14161a;
  --calculator-muted: #515a69;
  --calculator-track: #c9cbd1;
  --calculator-rate: #c7f1d8;
  --calculator-rate-ink: #075728;
  --calculator-premium: #d3d6db;
  --calculator-premium-ink: #1a1c22;
  --pattern-small: url('/images/seller/calculator/pattern-light-360.svg');
  --pattern-medium: url('/images/seller/calculator/pattern-light-720.svg');
  --pattern-large: url('/images/seller/calculator/pattern-light-1024.svg');
  --pattern-wide: url('/images/seller/calculator/pattern-light-1920.svg');
}

.calculator-panel {
  position: relative;
  isolation: isolate;
}

.calculator-content {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 20px;
  min-width: 0;
  padding: 0 16px;
}

.calculator-heading {
  display: grid;
  gap: 8px;
}

.calculator-heading h2 {
  font-size: 24px;
  line-height: 32px;
  letter-spacing: -.04em;
}

.calculator-heading p {
  color: var(--calculator-muted);
  font-size: 14px;
  line-height: 20px;
}

.calculator-fields {
  display: grid;
  gap: 24px;
}

.calculator-field {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 60px;
  padding: 8px 12px;
  border-radius: 12px;
  background: var(--bg-primary);
}

.calculator-field:hover,
.calculator-field:focus-within {
  box-shadow: inset 0 0 0 2px var(--brand);
}

.calculator-field span {
  color: color-mix(in srgb, var(--text-secondary), var(--calculator-text) 20%);
  font-size: 12px;
  line-height: 18px;
}

.calculator-field input {
  width: 100%;
  padding: 0;
  font-weight: 700;
  line-height: 24px;
  border: 0;
  outline: 0;
  background: transparent;
}

.calculator-slider {
  position: relative;
  padding: 0 12px;
  margin-top: -11px;
}

.calculator-slider input {
  display: block;
  width: 100%;
  height: 20px;
  padding: 0;
  margin: 0;
  appearance: none;
  border-radius: 999px;
  background: transparent;
  cursor: grab;
}

.calculator-slider input:active { cursor: grabbing; }

.calculator-slider input::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(to right, var(--brand) var(--slider-fill), var(--calculator-track) var(--slider-fill));
}

.calculator-slider input::-moz-range-track {
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(to right, var(--brand) var(--slider-fill), var(--calculator-track) var(--slider-fill));
}

.calculator-slider input::-webkit-slider-thumb {
  width: 20px;
  height: 20px;
  margin-top: -7px;
  appearance: none;
  border: 2px solid var(--bg-primary);
  border-radius: 50%;
  background: var(--brand);
}

.calculator-slider input::-moz-range-thumb {
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  border: 2px solid var(--bg-primary);
  border-radius: 50%;
  background: var(--brand);
}

.calculator-bounds {
  display: flex;
  justify-content: space-between;
  margin-top: -1px;
  color: color-mix(in srgb, var(--text-secondary), var(--calculator-text) 20%);
  font-size: 14px;
  line-height: 20px;
}

.calculator-result {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border-radius: 24px;
  background: var(--bg-primary);
}

.calculator-summary {
  display: grid;
  flex: 1;
  gap: 12px;
  min-width: 0;
}

.calculator-commission {
  display: flex;
  min-width: 0;
  height: 28px;
  padding: 2px;
  margin: 0;
  border: 0;
  border-radius: 8px;
  background: var(--bg-tertiary);
}

.calculator-commission label {
  position: relative;
  display: flex;
  flex: 1;
  cursor: pointer;
}

.calculator-commission span {
  display: grid;
  width: 100%;
  place-items: center;
  border-radius: 6px;
  color: var(--calculator-muted);
  font-size: 12px;
  font-weight: 700;
}

.calculator-commission label:hover span {
  background: var(--bg-tertiary-hover);
}

.calculator-commission input:checked + span {
  background: var(--calculator-rate);
  color: var(--calculator-rate-ink);
}

.calculator-commission .premium input:checked + span {
  background: var(--calculator-premium);
  color: var(--calculator-premium-ink);
}

.calculator-commission input:focus-visible + span {
  outline: 2px solid var(--brand);
  outline-offset: 2px;
}

.calculator-payout {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  white-space: nowrap;
}

.calculator-payout > span {
  color: color-mix(in srgb, var(--text-secondary), var(--calculator-text) 20%);
  font-size: 14px;
  line-height: 20px;
}

.calculator-payout output {
  overflow: hidden;
  font-size: 24px;
  font-weight: 700;
  line-height: 32px;
  text-overflow: ellipsis;
}

.calculator-cta {
  width: 100%;
  height: 40px;
  color: #fff;
  font-size: 16px;
  line-height: 24px;
  box-shadow: inset 0 -2px var(--btn-shadow);
}

.calculator-cta:active {
  translate: 0 2px;
  box-shadow: none;
}

.calculator-art {
  position: relative;
  flex: none;
  height: 336px;
  overflow: hidden;
}

.calculator-scene {
  --pattern: var(--pattern-small);
  position: absolute;
  top: 0;
  left: 50%;
  width: 360px;
  height: 100%;
  translate: -50% 0;
}

.calculator-pattern {
  position: absolute;
  top: 0;
  left: 49px;
  width: 263px;
  height: 100%;
  background: var(--pattern) center / 100% 100% no-repeat;
}

.calculator-rocket,
.calculator-premium-label {
  position: absolute;
  pointer-events: none;
}

.calculator-rocket {
  top: 112px;
  left: -66px;
  width: 180px;
  height: 180px;
}

.calculator-premium-label {
  z-index: 3;
  top: 30px;
  left: 69px;
  width: 221px;
  height: 84px;
}

.calculator-scene img {
  width: 100%;
  height: 100%;
  object-fit: fill;
}

.calculator-benefits {
  position: absolute;
  z-index: 2;
  top: 118px;
  left: 57px;
  display: grid;
  gap: 12px;
  width: 432px;
  transform: scale(.685);
  transform-origin: top left;
}

.calculator-benefit {
  display: flex;
  align-items: center;
  gap: 8.75px;
  min-height: 72px;
  padding: 16px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--bg-primary) 80%, transparent);
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--bg-primary), #000 4%);
  backdrop-filter: blur(20px);
}

.calculator-benefit-icon {
  display: grid;
  flex: none;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 50%;
  background: var(--official-bg);
  color: var(--brand);
}

.calculator-benefit-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 17.5px;
  font-weight: 400;
  line-height: 20px;
  white-space: nowrap;
}

.calculator-benefit p {
  color: var(--calculator-muted);
  font-size: 14.6px;
  line-height: 18px;
  white-space: nowrap;
}

.calculator-badge {
  padding: 0 6px;
  border-radius: 6px;
  background: var(--calculator-rate);
  color: var(--calculator-rate-ink);
  font-size: 10px;
  font-weight: 500;
  line-height: 20px;
}

@media (min-width: 720px) {
  .seller-calculator { border-radius: 20px; }
  .calculator-content { gap: 24px; }
  .calculator-heading { gap: 12px; }
  .calculator-heading h2 { font-size: 32px; line-height: 40px; }
  .calculator-heading p { font-size: 16px; line-height: 24px; }
  .calculator-field { height: 76px; padding: 12px 20px; border-radius: 16px; }
  .calculator-field span { font-size: 14px; line-height: 20px; }
  .calculator-field input { font-size: 18px; line-height: 28px; }
  .calculator-slider { padding: 0 20px; }
  .calculator-commission { height: 32px; border-radius: 10px; }
  .calculator-commission span { font-size: 14px; border-radius: 8px; }
  .calculator-payout { justify-content: flex-start; }
  .calculator-cta { height: 52px; font-size: 18px; line-height: 28px; }
  .calculator-art { height: 508px; }
  .calculator-scene { --pattern: var(--pattern-medium); width: 720px; }
  .calculator-pattern { width: 347px; left: 32px; }
  .calculator-rocket { top: 152px; left: 27px; width: 338px; height: 338px; }
  .calculator-premium-label { top: 28px; left: 197px; width: 360px; height: 136px; }
  .calculator-benefits { top: 166px; left: 293px; width: 369px; gap: 8px; transform: none; }
  .calculator-benefit { gap: 12px; }
  .calculator-benefit-heading { font-size: 14px; }
  .calculator-benefit p { font-size: 12px; }
}

@media (min-width: 1024px) {
  .seller-calculator { padding: 48px 20px; border-radius: 0; background: var(--bg-primary); }
  .calculator-panel {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    overflow: hidden;
    border-radius: 32px;
    background: var(--calculator-panel);
  }
  .calculator-content { flex: 1; gap: 32px; padding: 48px 12px 48px 32px; }
  .calculator-heading h2 { font-size: 36px; line-height: 44px; }
  .calculator-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
  .calculator-result { flex-direction: row; align-items: center; padding-right: 32px; border-radius: 16px; }
  .calculator-summary { gap: 8px; }
  .calculator-cta { width: 240px; }
  .calculator-art { width: 388px; height: 480px; }
  .calculator-scene { --pattern: var(--pattern-large); width: 388px; }
  .calculator-pattern { left: 27px; }
  .calculator-rocket { top: 63px; left: 0; width: 105px; height: 118px; z-index: 3; }
  .calculator-premium-label { top: 63px; left: 47px; width: 319px; height: 121px; z-index: 1; }
  .calculator-benefits { top: 195px; left: 23px; transform: scale(.905); }
}

@media (min-width: 1280px) {
  .calculator-content { flex: none; width: 780px; padding: 48px; }
  .calculator-cta { width: 301px; }
  .calculator-art { position: absolute; top: 0; right: 0; width: 780px; height: 456px; }
  .calculator-scene { --pattern: var(--pattern-wide); width: 780px; }
  .calculator-pattern { left: 72px; }
  .calculator-rocket { top: 75px; left: 74px; width: 323px; height: 323px; z-index: 1; }
  .calculator-premium-label { top: 36px; left: 317px; width: 332px; height: 126px; z-index: 3; }
  .calculator-benefits { top: 150px; left: 299px; transform: none; }
}

@media (max-width: 359px) {
  .calculator-benefits { transform: scale(.62); }
  .calculator-payout output { font-size: 21px; }
}
</style>
