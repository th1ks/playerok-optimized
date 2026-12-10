import type { ChatAttachment } from '#shared/utils/chat'
import { imgSize } from '../composables/useFormat'

export function chatImageSources(image: ChatAttachment, fullSize = false) {
  const size = fullSize ? 1600 : 640
  const urls = fullSize ? [image.url, image.previewUrl] : [image.previewUrl, image.url]
  const sources = urls.flatMap(url => {
    if (!url) return []
    if (url.startsWith('blob:')) return [url]
    if (!url.startsWith('https://') || !URL.canParse(url)) return []
    const parsed = new URL(url)
    if (parsed.username || parsed.password) return []
    if (parsed.hostname === 'sapi.playerok.com') return [imgSize(url, size)]
    if (fullSize || url === image.previewUrl || /\.gif(?:[?#]|$)/i.test(url)) return [url, imgSize(url, size)]
    return [imgSize(url, size), url]
  })
  return [...new Set(sources)]
}

export function chatImageFrame({ width, height }: Pick<ChatAttachment, 'width' | 'height'>) {
  if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return undefined
  const ratio = Math.min(3, Math.max(.5, width / height))
  return { '--chat-image-ratio': ratio, '--chat-image-width': `${Math.min(360, Math.round(320 * ratio))}px` }
}
