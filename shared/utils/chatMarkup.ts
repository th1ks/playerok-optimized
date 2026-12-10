import { find } from 'linkifyjs'
import { escapeDescriptionText, hasDescriptionTags, itemDescription, plainDescriptionForEditor } from './itemDescription'

const webProtocols = new Set(['http:', 'https:'])
const unsafePrefix = /(?:^|[\s([{«])([a-z][a-z0-9+.-]*:)[^\s<>"']*$/i

function renderChatLinks(text: string) {
  let html = ''
  let cursor = 0
  for (const match of find(text, undefined, { defaultProtocol: 'https' })) {
    if (!URL.canParse(match.href)) continue
    const url = new URL(match.href)
    const web = webProtocols.has(url.protocol)
    if ((!web && url.protocol !== 'mailto:') || url.username || url.password) continue
    const prefix = unsafePrefix.exec(text.slice(cursor, match.start))?.[1]?.toLowerCase()
    if (prefix && !webProtocols.has(prefix) && prefix !== 'mailto:') continue

    const href = escapeDescriptionText(match.href).replace(/"/g, '&quot;')
    const target = web ? ' target="_blank" rel="noopener noreferrer nofollow"' : ''
    html += escapeDescriptionText(text.slice(cursor, match.start))
    html += `<a href="${href}"${target}>${escapeDescriptionText(match.value)}</a>`
    cursor = match.end
  }
  return html + escapeDescriptionText(text.slice(cursor))
}

export function chatMarkup(value: string, mode: 'view' | 'edit' | 'save' = 'view') {
  // Keep plain chat text literal. Apply the description allowlist to messages containing formatting tags.
  if (hasDescriptionTags(value)) return itemDescription(value, mode === 'edit' ? 'edit' : 'save', mode === 'view' ? renderChatLinks : undefined)
  if (mode === 'edit') return { html: plainDescriptionForEditor(value), text: value }
  return { html: mode === 'view' ? renderChatLinks(value) : value, text: value }
}
