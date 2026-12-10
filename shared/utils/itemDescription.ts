import { parseDocument } from 'htmlparser2'

type DescriptionNode = ReturnType<typeof parseDocument>['children'][number]

const tags = new Set(['i', 'u', 'b', 's', 'strong', 'br', 'ul', 'ol', 'li'])
const ignored = new Set(['script', 'style', 'template', 'svg', 'math', 'iframe', 'object', 'noscript'])
const aliases: Record<string, string> = { em: 'i', strike: 's', del: 's' }
const webLink = /https?:\/\/[^\s<>"']+/gi

export function escapeDescriptionText(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function hasDescriptionTags(value: string, includeBreaks = true) {
  for (const match of value.matchAll(/<\/?([a-z][\w-]*)(?=[\s/>])[^>]*>/gi)) {
    const tag = match[1]!.toLowerCase()
    if ((includeBreaks || tag !== 'br') && (tags.has(tag) || Object.hasOwn(aliases, tag))) return true
  }
  return false
}

function linkify(text: string) {
  let html = ''
  let position = 0
  for (const match of text.matchAll(webLink)) {
    const url = match[0].replace(/[.,!?)}\]]+$/, '')
    if (!URL.canParse(url)) continue
    html += escapeDescriptionText(text.slice(position, match.index))
    html += `<a href="${escapeDescriptionText(url)}" target="_blank" rel="noopener noreferrer nofollow">${escapeDescriptionText(url)}</a>`
    position = match.index + url.length
  }
  return html + escapeDescriptionText(text.slice(position))
}

export function itemDescription(value: string, mode: 'view' | 'edit' | 'save' = 'view', renderText?: (text: string) => string) {
  let html = ''
  let text = ''

  function lineBreak() {
    html += mode === 'edit' ? '<br>' : '\n'
    text += '\n'
  }

  function visit(node: DescriptionNode, depth: number) {
    if (depth > 64) return
    if (node.type === 'text') {
      const value = node.data.replace(/\r\n?/g, '\n')
      text += value
      if (renderText) html += renderText(value)
      else html += mode === 'view' ? linkify(value) : mode === 'edit' ? escapeDescriptionText(value).replace(/\n/g, '<br>') : escapeDescriptionText(value)
      return
    }
    if (node.type !== 'tag' || ignored.has(node.name)) return
    const tag = Object.hasOwn(aliases, node.name) ? aliases[node.name] : node.name
    if (tag === 'br') {
      html += '<br>'
      text += '\n'
      return
    }
    const allowed = tags.has(tag) || (mode === 'view' && tag === 'pl-mask')
    const block = !allowed && (tag === 'div' || tag === 'p')
    if (block && text && !text.endsWith('\n')) lineBreak()
    if (allowed) html += `<${tag}>`
    for (const child of node.children) visit(child, depth + 1)
    if (allowed) html += `</${tag}>`
    if (tag === 'li') text += '\n'
  }

  for (const node of parseDocument(value.trim()).children) visit(node, 0)
  return { html, text: text.trim() }
}

export function plainDescriptionForEditor(value: string) {
  return escapeDescriptionText(value.replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>')
}
