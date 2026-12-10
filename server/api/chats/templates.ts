import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chatIdPattern, chatTextLimit } from '../../../shared/utils/chat'
import { chatTemplateGroupLimit, chatTemplateTitleLimit, type ChatTemplate, type ChatTemplateAction, type ChatTemplateLibrary } from '../../../shared/utils/chatTemplates'
import { requireChatSession } from '../../utils/chatService'
import { gql } from '../../utils/upstream'

const writes = new Map<string, Promise<ChatTemplateLibrary>>()

async function readTemplates(path: string): Promise<ChatTemplateLibrary> {
  try {
    const stored = JSON.parse(await readFile(path, 'utf8')) as ChatTemplateLibrary | ChatTemplate[]
    const items = Array.isArray(stored) ? stored : stored.items
    const groups = Array.isArray(stored) ? [] : stored.groups
    return { items, groups: [...new Set([...groups, ...items.map(item => item.group)])] }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { items: [], groups: [] }
    throw error
  }
}

function actionFrom(body: Record<string, unknown> | null | undefined): ChatTemplateAction {
  const { action, id, offset, previous } = body ?? {}
  const group = typeof body?.group === 'string' ? body.group.trim() : ''
  const validGroup = !!group && group.length <= chatTemplateGroupLimit
  const validId = typeof id === 'string' && chatIdPattern.test(id)
  const validOffset = offset === -1 || offset === 1

  if (action === 'save') {
    const title = typeof body?.title === 'string' ? body.title.trim() : ''
    const text = typeof body?.text === 'string' ? body.text.trim() : ''
    if ((id === undefined || validId) && validGroup && title && title.length <= chatTemplateTitleLimit && text && text.length <= chatTextLimit) {
      return { action, id: typeof id === 'string' ? id : undefined, group, title, text }
    }
    throw createError({ statusCode: 422, message: 'Проверьте название, группу и текст шаблона' })
  }
  if (action === 'remove' && validId) return { action, id }
  if (action === 'saveGroup' && validGroup && (previous === undefined ||
    (typeof previous === 'string' && !!previous && previous.length <= chatTemplateGroupLimit))) {
    return { action, group, previous }
  }
  if (action === 'removeGroup' && validGroup) return { action, group }
  if (action === 'moveGroup' && validGroup && validOffset) return { action, group, offset }
  if (action === 'moveTemplate' && validId && validOffset) return { action, id, offset }
  throw createError({ statusCode: 422, message: 'Проверьте данные шаблона или списка' })
}

function swap<T>(entries: T[], from: number, to: number | undefined) {
  if (to === undefined || to < 0 || to >= entries.length) return
  const [first, second] = [entries[from], entries[to]] as [T, T]
  entries[from] = second
  entries[to] = first
}

function applyAction(library: ChatTemplateLibrary, change: ChatTemplateAction) {
  const { items, groups } = library
  if ('id' in change && change.id) {
    const index = items.findIndex(item => item.id === change.id)
    if (index < 0) throw createError({ statusCode: 404, message: 'Шаблон не найден' })
    if (change.action === 'remove') items.splice(index, 1)
    if (change.action === 'moveTemplate') {
      const positions = items.flatMap((item, position) => item.group === items[index]?.group ? [position] : [])
      swap(items, index, positions[positions.indexOf(index) + change.offset])
    }
  }
  if (change.action === 'save') {
    const { id, title, group, text } = change
    if (!id && items.length >= 100) throw createError({ statusCode: 422, message: 'Достигнут лимит в 100 шаблонов' })
    const template: ChatTemplate = { id: id ?? randomUUID(), title, group, text }
    const index = id ? items.findIndex(item => item.id === id) : items.length
    items[index] = template
    if (!groups.includes(group)) groups.push(group)
  }

  if (change.action === 'saveGroup') {
    const { previous, group } = change
    if (group !== previous && groups.includes(group)) throw createError({ statusCode: 409, message: 'Список с таким названием уже есть' })
    if (!previous) groups.push(group)
    else {
      const index = groups.indexOf(previous)
      if (index < 0) throw createError({ statusCode: 404, message: 'Список не найден' })
      groups[index] = group
      for (const item of items) if (item.group === previous) item.group = group
    }
  }
  if (change.action === 'removeGroup' || change.action === 'moveGroup') {
    const index = groups.indexOf(change.group)
    if (index < 0) throw createError({ statusCode: 404, message: 'Список не найден' })
    if (change.action === 'moveGroup') swap(groups, index, index + change.offset)
    else {
      groups.splice(index, 1)
      library.items = items.filter(item => item.group !== change.group)
    }
  }
}

export default defineEventHandler(async event => {
  requireChatSession(event)
  assertMethod(event, ['GET', 'POST'])
  const { viewer } = await gql<{ viewer: { id: string } | null }>('viewer', {}, event)
  if (!viewer?.id) throw createError({ statusCode: 401 })
  const directory = useRuntimeConfig(event).chatTemplatesDirectory
  const accountKey = createHash('sha256').update(viewer.id.toLowerCase()).digest('hex')
  const path = join(directory, `${accountKey}.json`)
  if (getMethod(event) === 'GET') return readTemplates(path)

  const change = actionFrom(await readBody<Record<string, unknown>>(event))
  const write = (writes.get(path) ?? Promise.resolve()).catch(() => undefined).then(async () => {
    const library = await readTemplates(path)
    applyAction(library, change)
    await mkdir(directory, { recursive: true, mode: 0o700 })
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
      await writeFile(temporary, JSON.stringify(library), { mode: 0o600 })
      await rename(temporary, path)
    } finally {
      await rm(temporary, { force: true })
    }
    return library
  })
  writes.set(path, write)
  try {
    return await write
  } finally {
    if (writes.get(path) === write) writes.delete(path)
  }
})
