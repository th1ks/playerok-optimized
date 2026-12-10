<template>
  <AppModal :open="open" :title="heading" :back="screen !== 'list' || groupView" :full="screen !== 'remove' && screen !== 'group-remove'"
    @back="back" @close="close">
    <div v-if="open && screen === 'list'" class="template-library">
      <div class="template-search"><Icon name="search" :size="20" />
        <input v-model="search" type="search" placeholder="Поиск шаблона" aria-label="Поиск шаблона" />
        <button v-if="search" type="button" @click="search = ''">Сбросить</button>
      </div>
      <div v-if="!groupView && !query && groups.length" class="template-groups" role="group" aria-label="Списки шаблонов">
        <button type="button" :aria-pressed="!currentGroup" @click="activeGroup = ''">
          Все <span>{{ items.length }}</span>
        </button>
        <button v-for="group in groups" :key="group.name" type="button" :aria-pressed="currentGroup === group.name" @click="activeGroup = group.name">
          {{ group.name }} <span>{{ group.count }}</span>
        </button>
      </div>
      <div v-if="loading && !items.length" class="template-list" aria-busy="true">
        <span v-for="i in 3" :key="i" class="skeleton template-skeleton" />
      </div>
      <p v-else-if="loadError" role="alert" class="template-error">{{ loadError }} <button type="button" @click="load()">Повторить</button></p>
      <ul v-else-if="shown.length" class="template-list">
        <li v-for="(item, index) in shown" :key="item.id" class="template-entry">
          <button type="button" class="template-pick" @click="choose(item)">
            <strong>{{ item.title }}</strong>
            <span class="template-preview" v-html="chatMarkup(item.text, 'edit').html" />
            <small v-if="query || !currentGroup">{{ item.group }}</small>
          </button>
          <div v-if="groupView && !query" class="template-order">
            <button type="button" :aria-label="`Поднять шаблон «${item.title}»`" :disabled="saving || index === 0" @click="mutate({ action: 'moveTemplate', id: item.id, offset: -1 })">↑</button>
            <button type="button" :aria-label="`Опустить шаблон «${item.title}»`" :disabled="saving || index === shown.length - 1" @click="mutate({ action: 'moveTemplate', id: item.id, offset: 1 })">↓</button>
          </div>
          <button type="button" class="template-entry-edit" :aria-label="`Редактировать шаблон «${item.title}»`" :disabled="loading || saving" @click="edit(item)"><Icon name="edit" :size="20" /></button>
        </li>
      </ul>
      <p v-else class="template-empty">{{ query ? 'Шаблоны не найдены' : 'Шаблонов пока нет' }}</p>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </div>
    <div v-else-if="open && screen === 'groups'" class="template-library">
      <p v-if="loadError" role="alert" class="template-error">{{ loadError }} <button type="button" @click="load()">Повторить</button></p>
      <ul v-else-if="groups.length" class="template-list">
        <li v-for="(group, index) in groups" :key="group.name" class="template-entry">
          <button type="button" class="template-pick" @click="openGroup(group.name)">
            <strong>{{ group.name }}</strong>
            <small>Шаблонов: {{ group.count }}</small>
          </button>
          <div class="template-order">
            <button type="button" :aria-label="`Поднять список «${group.name}»`" :disabled="saving || index === 0" @click="mutate({ action: 'moveGroup', group: group.name, offset: -1 })">↑</button>
            <button type="button" :aria-label="`Опустить список «${group.name}»`" :disabled="saving || index === groups.length - 1" @click="mutate({ action: 'moveGroup', group: group.name, offset: 1 })">↓</button>
          </div>
          <button type="button" class="template-entry-edit" :aria-label="`Редактировать список «${group.name}»`" :disabled="loading || saving" @click="editGroup(group.name)"><Icon name="edit" :size="20" /></button>
        </li>
      </ul>
      <p v-else class="template-empty">Списков пока нет</p>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </div>
    <form v-else-if="open && screen === 'edit'" id="chat-template-form" class="template-form" @submit.prevent="saveTemplate">
      <label>Название<input v-model.trim="draft.title" :maxlength="chatTemplateTitleLimit" placeholder="Название шаблона" :disabled="saving" required /></label>
      <label>Список<input v-model.trim="draft.group" :maxlength="chatTemplateGroupLimit" list="chat-template-groups" placeholder="Название списка" :disabled="saving" required /></label>
      <datalist id="chat-template-groups"><option v-for="group in groups" :key="group.name" :value="group.name" /></datalist>
      <div class="template-text-field">
        <span>Текст</span>
        <ItemDescriptionEditor v-model="draft.text" class="template-editor" message required label="Текст шаблона"
          :disabled="saving" :invalid="textTooLong" :described-by="textTooLong ? 'template-length-error' : undefined" />
        <p v-if="textTooLong" id="template-length-error" class="template-error">В шаблоне может быть до {{ chatTextLimit }} символов с учётом форматирования.</p>
      </div>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </form>
    <div v-else-if="open && screen === 'remove'">
      <p>{{ items.find(item => item.id === draft.id)?.title }}</p>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </div>
    <form v-else-if="open && screen === 'group-edit'" id="chat-template-group-form" class="template-form" @submit.prevent="saveGroup">
      <label>Название<input v-model.trim="groupDraft.name" :maxlength="chatTemplateGroupLimit" placeholder="Название списка" :disabled="saving" required /></label>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </form>
    <div v-else-if="open && screen === 'group-remove'" class="template-library">
      <p>«{{ groupDraft.previous }}»</p>
      <p v-if="groupTemplateCount">Шаблонов в этом списке будет удалено: {{ groupTemplateCount }}</p>
      <p v-if="saveError" role="alert" class="template-error">{{ saveError }}</p>
    </div>
    <template #footer>
      <div class="template-actions">
        <template v-if="screen === 'list'">
          <button v-if="groupView" type="button" class="btn" :disabled="loading || saving" @click="editGroup(currentGroup)">Редактировать список</button>
          <button v-else type="button" class="btn" :disabled="loading || saving" @click="openGroups">Управление списками</button>
          <button type="button" class="btn btn-primary" :disabled="loading || saving" @click="edit()">Добавить шаблон</button>
        </template>
        <button v-else-if="screen === 'groups'" type="button" class="btn btn-primary" :disabled="loading || saving" @click="editGroup()">Добавить список</button>
        <template v-else-if="screen === 'edit'">
          <button v-if="draft.id" type="button" class="btn template-remove" :disabled="saving" @click="confirmRemoval">Удалить</button>
          <button type="submit" form="chat-template-form" class="btn btn-primary" :disabled="saving || !valid">Сохранить</button>
        </template>
        <template v-else-if="screen === 'group-edit'">
          <button v-if="groupDraft.previous" type="button" class="btn template-remove" :disabled="saving" @click="confirmRemoval">Удалить</button>
          <button type="submit" form="chat-template-group-form" class="btn btn-primary" :disabled="saving || !groupDraft.name">Сохранить</button>
        </template>
        <template v-else>
          <button type="button" class="btn" :disabled="saving" @click="back">Отмена</button>
          <button type="button" class="btn template-remove" :disabled="saving" @click="remove">Удалить</button>
        </template>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { chatTextLimit } from '#shared/utils/chat'
import { chatMarkup } from '#shared/utils/chatMarkup'
import { chatTemplateGroupLimit, chatTemplateTitleLimit, type ChatTemplate, type ChatTemplateAction, type ChatTemplateLibrary } from '#shared/utils/chatTemplates'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; select: [text: string] }>()
const { token } = useViewer()
const library = shallowRef<ChatTemplateLibrary>({ items: [], groups: [] })
const items = computed(() => library.value.items)
const search = ref('')
const activeGroup = ref<string | null>(null)
const groupView = ref(false)
const screen = ref<'list' | 'groups' | 'edit' | 'remove' | 'group-edit' | 'group-remove'>('list')
const draft = reactive({ id: undefined as string | undefined, title: '', group: '', text: '' })
const groupDraft = reactive({ previous: '', name: '' })
const loadError = ref('')
const saveError = ref('')
const loading = ref(false)
const saving = ref(false)
let sessionVersion = 0
const heading = computed(() => {
  switch (screen.value) {
    case 'list': return groupView.value ? currentGroup.value : 'Шаблоны'
    case 'groups': return 'Списки шаблонов'
    case 'edit': return draft.id ? 'Редактировать шаблон' : 'Добавить шаблон'
    case 'remove': return 'Удалить шаблон?'
    case 'group-edit': return groupDraft.previous ? 'Редактировать список' : 'Добавить список'
    case 'group-remove': return 'Удалить список?'
  }
})
const groups = computed(() => {
  const counts = new Map<string, number>()
  for (const item of items.value) counts.set(item.group, (counts.get(item.group) ?? 0) + 1)
  return library.value.groups.map(name => ({ name, count: counts.get(name) ?? 0 }))
})
const groupTemplateCount = computed(() => groups.value.find(group => group.name === groupDraft.previous)?.count ?? 0)
const currentGroup = computed(() => {
  const active = activeGroup.value
  if (active === '' || groups.value.some(group => group.name === active)) return active ?? ''
  return groups.value[0]?.name ?? ''
})
const query = computed(() => search.value.trim().toLowerCase())
const shown = computed(() => {
  const group = groupView.value || !query.value ? currentGroup.value : ''
  return items.value.filter(item => (!group || item.group === group) &&
    (!query.value || item.title.toLowerCase().includes(query.value)))
})
const templateBody = computed(() => chatMarkup(draft.text, 'save'))
const textTooLong = computed(() => Math.max(draft.text.length, templateBody.value.html.length) > chatTextLimit)
const valid = computed(() => !!(draft.title && draft.group && templateBody.value.text.trim()) && !textTooLong.value)

async function load() {
  if (loading.value || saving.value || !token.value) return
  const session = sessionVersion
  loading.value = true
  loadError.value = ''
  try {
    const data = await $fetch<ChatTemplateLibrary>('/api/chats/templates', { timeout: 5000, retry: 0 })
    if (sessionVersion === session) library.value = data
  } catch {
    if (sessionVersion === session) loadError.value = 'Не удалось загрузить шаблоны'
  } finally {
    if (sessionVersion === session) loading.value = false
  }
}
watch(() => props.open, (open) => {
  if (!open) return
  screen.value = 'list'
  groupView.value = false
  search.value = ''
  saveError.value = ''
  void load()
}, { immediate: true })
watch(token, () => {
  sessionVersion++
  library.value = { items: [], groups: [] }
  activeGroup.value = null
  loading.value = false
  saving.value = false
  loadError.value = ''
  saveError.value = ''
  emit('close')
}, { flush: 'sync' })
function close() { if (!saving.value) emit('close') }
function choose(item: ChatTemplate) {
  if (saving.value) return
  emit('select', item.text)
  close()
}
function edit(item?: ChatTemplate) {
  if (loading.value || saving.value) return
  Object.assign(draft, item ?? { id: undefined, title: '', group: currentGroup.value || 'Общие', text: '' })
  saveError.value = ''
  screen.value = 'edit'
}
function openGroups() {
  if (saving.value) return
  groupView.value = false
  search.value = ''
  saveError.value = ''
  screen.value = 'groups'
}
function openGroup(group: string) {
  if (saving.value) return
  groupView.value = true
  activeGroup.value = group
  search.value = ''
  saveError.value = ''
  screen.value = 'list'
}
function editGroup(group = '') {
  if (loading.value || saving.value) return
  Object.assign(groupDraft, { previous: group, name: group })
  saveError.value = ''
  screen.value = 'group-edit'
}
function back() {
  if (saving.value) return
  saveError.value = ''
  switch (screen.value) {
    case 'list': openGroups(); break
    case 'groups':
    case 'edit': screen.value = 'list'; break
    case 'remove': screen.value = 'edit'; break
    case 'group-edit': screen.value = groupView.value ? 'list' : 'groups'; break
    case 'group-remove': screen.value = 'group-edit'; break
  }
}
function confirmRemoval() {
  saveError.value = ''
  screen.value = screen.value === 'group-edit' ? 'group-remove' : 'remove'
}
async function saveTemplate() {
  if (!valid.value) return
  const body: ChatTemplateAction = { ...draft, action: 'save' }
  if (await mutate(body)) {
    if (activeGroup.value) activeGroup.value = body.group
    search.value = ''
    screen.value = 'list'
  }
}
async function saveGroup() {
  if (!groupDraft.name) return
  const body: ChatTemplateAction = { action: 'saveGroup', previous: groupDraft.previous || undefined, group: groupDraft.name }
  if (await mutate(body)) {
    if (groupView.value) openGroup(body.group)
    else screen.value = 'groups'
  }
}
async function remove() {
  if (screen.value === 'group-remove') {
    if (await mutate({ action: 'removeGroup', group: groupDraft.previous })) openGroups()
  } else if (draft.id && await mutate({ action: 'remove', id: draft.id })) {
    screen.value = 'list'
  }
}
async function mutate(body: ChatTemplateAction) {
  if (loading.value || saving.value || !token.value) return false
  const session = sessionVersion
  saving.value = true
  saveError.value = ''
  try {
    const data = await $fetch<ChatTemplateLibrary>('/api/chats/templates', { method: 'POST', body, retry: 0 })
    if (sessionVersion !== session) return false
    library.value = data
    loadError.value = ''
    return true
  } catch (cause) {
    if (sessionVersion === session) {
      saveError.value = (cause as { data?: { message?: string } })?.data?.message || 'Не удалось сохранить изменения'
    }
    return false
  } finally {
    if (sessionVersion === session) saving.value = false
  }
}
</script>

<style scoped>
.template-library { display: grid; align-content: start; gap: 16px; }
.template-search, .template-form input { border: 0; border-radius: 8px; background: var(--bg-secondary); color: var(--text-primary); }
.template-search { display: flex; align-items: center; gap: 10px; padding: 0 14px; color: var(--text-secondary); height: 48px; }
.template-search input { width: 100%; border: 0; background: transparent; color: var(--text-primary); outline: 0; }
.template-search input::-webkit-search-cancel-button { display: none; }
.template-search button { color: var(--brand); font-size: 14px; }
.template-groups { display: flex; gap: 8px; overflow-x: auto; padding: 2px; }
.template-groups button { flex: none; padding: 6px 12px; border: 1px solid var(--divider); border-radius: 8px; }
.template-groups button[aria-pressed=true] { background: var(--bg-secondary); border-color: var(--brand); }
.template-groups span, .template-empty { color: var(--text-secondary); font-size: 14px; }
.template-error button { color: var(--brand); }
.template-list { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; }
.template-entry { display: flex; min-width: 0; align-items: start; border-bottom: 1px solid var(--divider); }
.template-pick { display: grid; gap: 4px; flex: 1; min-width: 0; text-align: left; padding: 12px 0; }
.template-pick strong { font-weight: 600; overflow-wrap: anywhere; }
.template-pick > span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; color: var(--text-secondary); white-space: pre-wrap; overflow-wrap: anywhere; }
.template-preview :deep(ul), .template-preview :deep(ol) { padding-inline-start: 24px; }
.template-preview :deep(ul) { list-style: disc; }
.template-preview :deep(ol) { list-style: decimal; }
.template-pick small { color: var(--text-tertiary); }
.template-entry-edit, .template-order button { display: grid; place-items: center; min-width: 44px; min-height: 44px; color: var(--text-secondary); }
.template-order { display: flex; }
.template-order button:disabled { opacity: .35; }
.template-pick:hover strong, .template-entry-edit:hover { color: var(--brand); }
.template-form { display: grid; gap: 12px; }
.template-form label, .template-text-field { display: grid; gap: 6px; }
.template-form input { width: 100%; padding: 12px; }
.template-form .template-editor :deep(.description-editable) { min-height: 146px; max-height: 260px; padding: 12px; background: var(--bg-secondary); font-size: 16px; line-height: 24px; }
.template-form .template-editor :deep(.description-editable[data-empty="true"]::before) { top: 12px; left: 12px; }
.template-search:focus-within, .template-form input:focus-visible, .template-editor :deep(.description-editable:focus-visible) { outline: 2px solid var(--brand); outline-offset: -2px; }
.template-error, .template-remove { color: var(--red); }
.template-actions { display: flex; gap: 10px; }
.template-actions .btn { flex: 1; }
.template-skeleton { height: 68px; margin-block: 4px; }
</style>
