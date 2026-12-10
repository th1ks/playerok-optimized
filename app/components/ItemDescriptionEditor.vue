<template>
  <div ref="root" class="description-input" :class="{ 'description-message': message }">
    <div ref="editor" class="description-editable" role="textbox" aria-multiline="true" :aria-required="required || !message"
      :aria-label="label" :aria-invalid="invalid" :aria-describedby="describedBy" :aria-disabled="disabled"
      :contenteditable="!disabled" :data-placeholder="label" :data-empty="!model"
      @input="sync" @blur="emit('blur')" @paste="paste" @keydown="emit('keydown', $event)" @scroll.passive="updateToolbar"
      @drop.prevent @compositionstart="composing = true" @compositionend="endComposition" />
    <div v-if="position && !disabled" ref="toolbar" class="description-toolbar" role="group" aria-label="Форматирование"
      :style="{ left: `${position.x}px`, top: `${position.y}px` }" @pointerdown.prevent @keydown.esc.prevent.stop="hideToolbar">
      <button v-for="format in formats" :key="format.command" type="button" class="description-format"
        :aria-label="format.label" :title="format.label" :aria-pressed="activeFormats.includes(format.command)"
        @click="apply(format.command)"><span :class="format.command" aria-hidden="true">{{ format.icon }}</span></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { hasDescriptionTags, itemDescription, plainDescriptionForEditor } from '#shared/utils/itemDescription'
import { chatMarkup } from '#shared/utils/chatMarkup'

const props = defineProps<{ label: string; invalid?: boolean; describedBy?: string; disabled?: boolean; message?: boolean; required?: boolean }>()
const model = defineModel<string>({ required: true })
const emit = defineEmits<{ input: []; blur: []; paste: [event: ClipboardEvent]; keydown: [event: KeyboardEvent] }>()
const formats = [
  { command: 'bold', label: 'Жирный', icon: 'Ж' },
  { command: 'italic', label: 'Курсив', icon: 'К' },
  { command: 'underline', label: 'Подчёркнутый', icon: 'П' },
  { command: 'strikeThrough', label: 'Зачёркнутый', icon: 'З' },
  { command: 'insertUnorderedList', label: 'Маркированный список', icon: '≡' },
  { command: 'insertOrderedList', label: 'Нумерованный список', icon: '1.' },
] as const
type Command = typeof formats[number]['command']

const root = ref<HTMLElement | null>(null)
const editor = ref<HTMLElement | null>(null)
const toolbar = ref<HTMLElement | null>(null)
const position = ref<{ x: number; y: number } | null>(null)
const activeFormats = ref<Command[]>([])
let selectionRange: Range | undefined
let caretRange: Range | undefined
let lastValue: string | undefined
let composing = false

function hideToolbar() {
  position.value = null
  selectionRange = undefined
}

function updateToolbar() {
  const field = editor.value
  const wrapper = root.value
  const selection = document.getSelection()
  if (props.message && field && selection?.rangeCount && field.contains(selection.anchorNode) && field.contains(selection.focusNode)) {
    caretRange = selection.getRangeAt(0).cloneRange()
  }
  if (!field || !wrapper || props.disabled || !selection?.rangeCount || selection.isCollapsed ||
      !field.contains(selection.anchorNode) || !field.contains(selection.focusNode)) {
    if (!toolbar.value?.contains(document.activeElement)) hideToolbar()
    return
  }
  const range = selection.getRangeAt(0)
  const rect = range.getBoundingClientRect()
  const fieldBounds = field.getBoundingClientRect()
  if ((!rect.width && !rect.height) || rect.bottom < fieldBounds.top || rect.top > fieldBounds.bottom) return hideToolbar()
  selectionRange = range.cloneRange()
  const bounds = wrapper.getBoundingClientRect()
  const toolbarWidth = Math.min(232, bounds.width)
  position.value = {
    x: Math.max(toolbarWidth / 2, Math.min(rect.left + rect.width / 2 - bounds.left, bounds.width - toolbarWidth / 2)),
    y: rect.top - bounds.top,
  }
  activeFormats.value = formats.filter(format => document.queryCommandState(format.command)).map(format => format.command)
}

function sync() {
  const field = editor.value
  if (composing || !field) return
  const description = itemDescription(field.innerHTML, 'save')
  lastValue = description.text ? (props.message && !hasDescriptionTags(description.html, false) ? description.text : description.html) : ''
  if (props.message && !lastValue && field.hasChildNodes()) {
    field.replaceChildren()
    caretRange = undefined
    hideToolbar()
  }
  model.value = lastValue
  emit('input')
  updateToolbar()
}

function endComposition() { composing = false; sync() }

function apply(command: Command) {
  if (props.disabled || !selectionRange || !editor.value) return
  editor.value.focus({ preventScroll: true })
  const selection = document.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(selectionRange)
  document.execCommand('styleWithCSS', false, 'false')
  document.execCommand(command)
  sync()
}

function paste(event: ClipboardEvent) {
  emit('paste', event)
  if (event.defaultPrevented) return
  event.preventDefault()
  if (props.disabled || !event.clipboardData) return
  const html = event.clipboardData.getData('text/html')
  const text = event.clipboardData.getData('text/plain')
  const safe = html ? itemDescription(html, 'edit').html : plainDescriptionForEditor(text)
  document.execCommand('insertHTML', false, safe)
  sync()
}

function insertMessage(value: string, limit: number) {
  const field = editor.value
  if (!field || props.disabled) return false
  const selection = document.getSelection()
  const range = caretRange && field.contains(caretRange.commonAncestorContainer) ? caretRange : document.createRange()
  if (range !== caretRange) { range.selectNodeContents(field); range.collapse(false) }
  if (model.value.length - range.toString().length + value.length > limit) return false
  field.focus({ preventScroll: true })
  selection?.removeAllRanges()
  selection?.addRange(range)
  document.execCommand('insertHTML', false, chatMarkup(value, 'edit').html)
  sync()
  return true
}

defineExpose({ getElement: () => editor.value, insertMessage })

function updateEditor() {
  if (!editor.value || model.value === lastValue) return
  lastValue = model.value
  caretRange = undefined
  hideToolbar()
  editor.value.innerHTML = (props.message ? chatMarkup(model.value, 'edit') : itemDescription(model.value, 'edit')).html
}
watch(model, updateEditor)
onMounted(() => {
  updateEditor()
  document.addEventListener('selectionchange', updateToolbar)
})
onBeforeUnmount(() => document.removeEventListener('selectionchange', updateToolbar))
</script>

<style scoped>
.description-input { position: relative; min-width: 0; }
.description-editable { min-height: 146px; max-height: 260px; overflow-y: auto; padding: 12px 16px; border: 1px solid transparent; border-radius: 8px; background: var(--bg-tertiary); color: var(--text-primary); outline: none; white-space: pre-wrap; overflow-wrap: anywhere; }
.description-editable[data-empty="true"]::before { position: absolute; top: 13px; left: 17px; content: attr(data-placeholder); color: var(--text-placeholder); pointer-events: none; }
.description-editable:focus-visible { border-color: var(--brand); }
.description-editable[aria-invalid="true"] { border-color: var(--red); }
.description-editable[aria-disabled="true"] { opacity: .7; }
.description-editable :deep(ul), .description-editable :deep(ol) { padding-inline-start: 24px; }
.description-editable :deep(ul) { list-style: disc; }
.description-editable :deep(ol) { list-style: decimal; }
.description-message .description-editable { min-height: 40px; max-height: 160px; padding: 8px 12px 8px 4px; border: 0; background: transparent; font-family: var(--chat-message-font); font-size: 16px; line-height: 24px; }
.description-message .description-editable[data-empty="true"]::before { top: 8px; left: 4px; color: var(--text-secondary); }
.description-message .description-editable[aria-invalid="true"] { box-shadow: inset 0 -1px var(--red); }
@media (min-width: 720px) {
  .description-message .description-editable { min-height: 52px; padding-block: 12px; font-size: 18px; line-height: 28px; }
  .description-message .description-editable[data-empty="true"]::before { top: 12px; }
}
.description-toolbar { position: absolute; z-index: 4; display: flex; padding: 4px; border: 1px solid var(--border-tertiary); border-radius: 10px; background: var(--bg-secondary); box-shadow: var(--shadow-pop); transform: translate(-50%, calc(-100% - 8px)); }
.description-format { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 6px; font-size: 15px; }
.description-format:hover { background: var(--bg-tertiary-hover); }
.description-format[aria-pressed="true"] { background: var(--btn); color: #fff; }
.description-format .bold { font-weight: 800; }
.description-format .italic { font-style: italic; }
.description-format .underline { text-decoration: underline; }
.description-format .strikeThrough { text-decoration: line-through; }
</style>
