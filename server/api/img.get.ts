import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

/**
 * Image resizer/proxy: GET /api/img?u=<cdn url>&h=240[&w=320]
 * The upstream CDN URLs are signed, so they cannot be resized there; we fetch the original once,
 * resize to webp with sharp and keep the result on disk. Repeated hits are served from disk/memory.
 */
const ALLOWED_HOSTS = new Set(['i.playerok.com', 'playerok.com', 'c4ff76d3-4b2c-44ab-8aa4-50f756d57464.selcdn.net', 'playerok.fra1.digitaloceanspaces.com', 'sapi.playerok.com'])
const CACHE_DIR = join(process.cwd(), '.cache', 'img')
const inflight = new Map<string, Promise<Buffer>>()

function clampInt(v: any, min: number, max: number, dflt: number) {
  const n = parseInt(String(v ?? ''), 10)
  if (!Number.isFinite(n)) return dflt
  return Math.max(min, Math.min(max, n))
}

async function build(u: string, w: number, h: number, q: number, token?: string): Promise<Buffer> {
  const res = await fetch(u, {
    signal: AbortSignal.timeout(10_000),
    headers: {
      ...(token ? { cookie: `token=${token}`, authorization: `Bearer ${token}` } : {}),
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      referer: 'https://playerok.com/',
      accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
    },
  })
  if (!res.ok) throw createError({ statusCode: res.status === 404 ? 404 : 502, statusMessage: 'upstream image ' + res.status })
  const src = Buffer.from(await res.arrayBuffer())
  let img = sharp(src, { animated: false, failOn: 'none' }).rotate()
  if (w && h) img = img.resize({ width: w, height: h, fit: 'cover', position: 'centre', withoutEnlargement: true })
  else if (h) img = img.resize({ height: h, withoutEnlargement: true })
  else if (w) img = img.resize({ width: w, withoutEnlargement: true })
  return img.webp({ quality: q, effort: 3 }).toBuffer()
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store')
  const qs = getQuery(event)
  const u = String(qs.u || '')
  let url: URL
  try { url = new URL(u) } catch { throw createError({ statusCode: 400, statusMessage: 'bad url' }) }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) throw createError({ statusCode: 403, statusMessage: 'host not allowed' })

  const h = clampInt(qs.h, 0, 2000, 0)
  const w = clampInt(qs.w, 0, 2000, 0)
  const q = clampInt(qs.q, 40, 95, 80)
  const authImage = url.hostname === 'sapi.playerok.com'
  const token = authImage ? sessionToken(event) : undefined
  const key = authImage
    ? createHash('sha256').update(JSON.stringify([u, w, h, q, token])).digest('hex')
    : createHash('sha1').update(`${u}|${w}|${h}|${q}`).digest('hex')
  const file = join(CACHE_DIR, key.slice(0, 2), key + '.webp')

  // Collapse concurrent requests for the same key
  let p = inflight.get(key)
  if (!p) {
    p = (async () => {
      if (!authImage) {
        try {
          const cached = await readFile(file)
          if (cached.length) return cached
        } catch {}
      }
      const buf = await build(u, w, h, q, token)
      if (authImage) return buf
      const tmp = file + '.' + process.pid + '.tmp'
      try {
        await mkdir(join(CACHE_DIR, key.slice(0, 2)), { recursive: true })
        await writeFile(tmp, buf)
        await rename(tmp, file)
      } catch { await rm(tmp, { force: true }).catch(() => {}) }
      return buf
    })()
    inflight.set(key, p)
    const finished = () => inflight.delete(key)
    void p.then(finished, finished)
  }
  const image = await p
  setHeader(event, 'content-type', 'image/webp')
  setHeader(event, 'cache-control', authImage ? 'private, no-store' : 'public, max-age=2592000, immutable')
  setHeader(event, 'x-img-key', key)
  return image
})
