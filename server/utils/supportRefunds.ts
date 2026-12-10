import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { chatIdPattern } from '../../shared/utils/chat'
import type { RefundProgress, RefundRequest } from '../../shared/utils/supportRefunds'
import { refundDealsPage, sendRefundLinks, UpstreamGqlError } from './upstream'

let database: DatabaseSync | undefined
export function refundDatabase(directory: string) {
  if (database) return database
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'refunds.sqlite'))
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS jobs (
      owner TEXT PRIMARY KEY, run TEXT NOT NULL, phase TEXT NOT NULL, updated INTEGER NOT NULL,
      found INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS receipts (
      owner TEXT NOT NULL, deal TEXT NOT NULL, message TEXT, PRIMARY KEY(owner, deal)
    );
    CREATE TABLE IF NOT EXISTS refund_selections (
      owner TEXT PRIMARY KEY, run TEXT NOT NULL, period TEXT NOT NULL, deals TEXT NOT NULL DEFAULT '[]'
    );`)
  return database = db
}

const working = "phase IN ('collecting','sending')"
const active = "phase IN ('collecting','sending','stopping')"
class RefundRunEnded extends Error {}
function expireJob(db: DatabaseSync, owner: string) {
  db.prepare(`UPDATE jobs SET phase='error', error='Отправка прервалась. Можно продолжить сбор.' WHERE owner=? AND ${active} AND updated<?`)
    .run(owner, Date.now() - 90_000)
}

export function refundProgress(db: DatabaseSync, owner: string): RefundProgress {
  expireJob(db, owner)
  const job = db.prepare(`SELECT j.phase, j.run, j.updated, j.found, j.sent, j.total, j.error, s.period
    FROM jobs j LEFT JOIN refund_selections s ON j.owner=s.owner AND j.run=s.run WHERE j.owner=?`).get(owner)
  if (!job) return { phase: 'idle', run: '', selection: null, updated: 0, found: 0, sent: 0, total: 0, uncertain: 0, error: '' }
  const { count } = db.prepare('SELECT count(*) AS count FROM receipts WHERE owner=? AND message IS NULL').get(owner)!
  const { period, ...progress } = job
  return { ...progress, uncertain: Number(count), selection: typeof period === 'string' ? JSON.parse(period) : null } as RefundProgress
}

export function stopRefunds(db: DatabaseSync, owner: string, run?: string) {
  db.prepare(`UPDATE jobs SET phase='stopping' WHERE owner=? AND run=COALESCE(?,run) AND ${working}`).run(owner, run ?? null)
}

function runRefundTask(db: DatabaseSync, owner: string, run: string,
  perform: (request: <T>(call: () => Promise<T>) => Promise<T>, touch: () => void) => Promise<void>) {
  const heartbeat = db.prepare(`UPDATE jobs SET updated=? WHERE owner=? AND run=? AND ${working}`)
  function touch() {
    if (!heartbeat.run(Date.now(), owner, run).changes) throw new RefundRunEnded()
  }
  async function waitForLimit(error: unknown) {
    const failure = error as { statusCode?: number; data?: { retryAt?: number } }
    if (failure?.statusCode !== 429) throw error
    const until = failure.data?.retryAt ?? Date.now() + 30_000
    while (Date.now() < until) {
      touch()
      await sleep(Math.min(20_000, until - Date.now()))
    }
  }
  async function throttled<T>(request: () => Promise<T>): Promise<T> {
    while (true) {
      touch()
      try { return await request() } catch (error) { await waitForLimit(error) }
    }
  }
  void perform(throttled, touch).catch(error => {
    const message = error instanceof UpstreamGqlError ? error.message :
      error instanceof Error && error.message.startsWith('Playerok не ') ? error.message : 'Не удалось завершить операцию. Попробуйте ещё раз.'
    db.prepare(`UPDATE jobs SET phase=CASE WHEN phase='stopping' THEN 'stopped' ELSE 'error' END, error=?, updated=?
      WHERE owner=? AND run=? AND ${active}`).run(message, Date.now(), owner, run)
  })
}

export function previewRefunds(db: DatabaseSync, owner: string, token: string, selection: RefundRequest, bounds: { start: number; end: number }) {
  expireJob(db, owner)
  const run = randomUUID()
  const period = JSON.stringify(selection)
  db.exec('BEGIN IMMEDIATE')
  try {
    const current = refundProgress(db, owner)
    if (current.phase === 'sending' || current.phase === 'stopping' ||
        (current.phase === 'collecting' && JSON.stringify(current.selection) === period)) {
      db.exec('COMMIT')
      return
    }
    db.prepare(`INSERT INTO jobs(owner,run,phase,updated) VALUES (?,?,'collecting',?)
      ON CONFLICT(owner) DO UPDATE SET run=excluded.run, updated=excluded.updated, phase='collecting', found=0, sent=0, total=0, error=''`)
      .run(owner, run, Date.now())
    db.prepare('INSERT OR REPLACE INTO refund_selections(owner,run,period) VALUES (?,?,?)').run(owner, run, period)
    db.exec('COMMIT')
  } catch (error) { db.exec('ROLLBACK'); throw error }
  runRefundTask(db, owner, run, async (throttled, touch) => {
    const ids = new Set<string>()
    const cursors = new Set<string>()
    let after: string | undefined
    while (true) {
      const { deals } = await throttled(() => refundDealsPage(token, owner, after))
      let beforePeriod = false
      for (const { node } of deals.edges) {
        if (!node || node.direction !== 'OUT' || node.status !== 'ROLLED_BACK' || !chatIdPattern.test(node.id)) continue
        const time = Date.parse(node.createdAt)
        if (time < bounds.start) beforePeriod = true
        if (time >= bounds.start && time <= bounds.end) ids.add(node.id.toLowerCase())
      }
      db.prepare('UPDATE jobs SET found=? WHERE owner=? AND run=?').run(ids.size, owner, run)
      if (beforePeriod || !deals.pageInfo.hasNextPage) break
      const cursor = deals.pageInfo.endCursor
      if (!cursor || cursors.has(cursor)) throw new Error('Playerok не вернул следующую страницу сделок. Повторите сбор.')
      cursors.add(cursor)
      after = cursor
      await sleep(1200)
    }
    db.exec('BEGIN IMMEDIATE')
    try {
      touch()
      const seen = db.prepare('SELECT 1 FROM receipts WHERE owner=? AND deal=?')
      const fresh = [...ids].filter(id => !seen.get(owner, id))
      db.prepare('UPDATE refund_selections SET deals=? WHERE owner=? AND run=?').run(JSON.stringify(fresh), owner, run)
      db.prepare("UPDATE jobs SET phase='ready', total=? WHERE owner=? AND run=?").run(fresh.length, owner, run)
      db.exec('COMMIT')
    } catch (error) { db.exec('ROLLBACK'); throw error }
  })
}

export function sendRefundPreview(db: DatabaseSync, owner: string, support: string, token: string, run: string) {
  const snapshot = db.prepare('SELECT deals FROM refund_selections WHERE owner=? AND run=?').get(owner, run)
  if (!snapshot) throw createError({ statusCode: 409, message: 'Период изменился. Проверьте обновлённый список сделок.' })
  const claimed = db.prepare("UPDATE jobs SET phase='sending', updated=? WHERE owner=? AND run=? AND phase='ready' AND total>0")
    .run(Date.now(), owner, run)
  if (!claimed.changes) return
  const fresh = JSON.parse(String(snapshot.deals)) as string[]
  runRefundTask(db, owner, run, async (throttled, touch) => {
    // A link with a UUID and its newline always take the same number of characters.
    const prefix = 'playerok.com/deal/'
    const batchSize = Math.floor(900 / (prefix.length + 36 + 1))
    const reserve = db.prepare('INSERT INTO receipts(owner,deal) VALUES (?,?)')
    const confirm = db.prepare('UPDATE receipts SET message=? WHERE owner=? AND deal=?')
    for (let index = 0; index < fresh.length; index += batchSize) {
      const batch = fresh.slice(index, index + batchSize)
      db.exec('BEGIN IMMEDIATE')
      try {
        touch()
        for (const id of batch) reserve.run(owner, id)
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
      const text = batch.map(id => prefix + id).join('\n')
      let message: string | undefined
      try {
        message = (await throttled(() => sendRefundLinks(token, support, text))).createChatMessage?.id
        if (!message) throw new Error('Playerok не подтвердил отправку сообщения')
      } catch (error) {
        // A timeout can follow a successful send. Only release links on a definite rejection.
        const code = error instanceof UpstreamGqlError ? error.errors[0]?.extensions?.code : undefined
        if (error instanceof RefundRunEnded || ['BAD_USER_INPUT', 'UNAUTHENTICATED', 'FORBIDDEN'].includes(code) ||
            [400, 401, 403, 422].includes((error as { statusCode?: number }).statusCode ?? 0)) {
          const release = db.prepare('DELETE FROM receipts WHERE owner=? AND deal=? AND message IS NULL')
          for (const id of batch) release.run(owner, id)
        }
        throw error
      }
      db.exec('BEGIN IMMEDIATE')
      try {
        for (const id of batch) confirm.run(message, owner, id)
        db.prepare('UPDATE jobs SET sent=sent+?, updated=? WHERE owner=? AND run=?').run(batch.length, Date.now(), owner, run)
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
      if (index + batchSize < fresh.length) await sleep(1600)
    }
    db.prepare("UPDATE jobs SET phase=CASE WHEN phase='stopping' THEN 'stopped' ELSE 'done' END, updated=? WHERE owner=? AND run=?").run(Date.now(), owner, run)
  })
}
