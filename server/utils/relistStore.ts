import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export interface RelistRule {
  item: string
  owner: string
  credential: string
  priority: string
  optionId: string
  period: number | null
  lastSale: string
  uncertain: number
  lease: string
  notice: string
  enabled: number
}

export class RelistStore {
  readonly db: DatabaseSync
  private readonly key: Buffer

  constructor(directory: string) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    const keyFile = join(directory, 'session.key')
    try { writeFileSync(keyFile, randomBytes(32), { flag: 'wx', mode: 0o600 }) }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
    this.key = readFileSync(keyFile)
    if (this.key.length !== 32) throw new Error('Invalid relisting encryption key')
    this.db = new DatabaseSync(join(directory, 'listings.sqlite'))
    this.db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS rules (
        item TEXT PRIMARY KEY, owner TEXT NOT NULL, credential TEXT NOT NULL, priority TEXT NOT NULL,
        optionId TEXT NOT NULL DEFAULT '', period INTEGER, lastSale TEXT NOT NULL DEFAULT '',
        uncertain INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0,
        lease TEXT NOT NULL DEFAULT '', leaseUntil INTEGER NOT NULL DEFAULT 0,
        notice TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1
      );
      CREATE INDEX IF NOT EXISTS relist_due ON rules(due);`)
    // Databases created by an earlier dev-server reload may already contain jobs.
    if (!this.db.prepare("SELECT name FROM pragma_table_info('rules') WHERE name='enabled'").get()) {
      this.db.exec('ALTER TABLE rules ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1')
    }
  }

  rule(id: string) {
    return this.db.prepare('SELECT * FROM rules WHERE item=?').get(id) as unknown as RelistRule | undefined
  }

  enable(item: string, owner: string, token: string, priority: string) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    cipher.setAAD(Buffer.from(owner))
    const data = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
    const credential = Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
    this.db.prepare(`INSERT INTO rules(item, owner, credential, priority) VALUES (?, ?, ?, ?)
      ON CONFLICT(item) DO UPDATE SET credential=excluded.credential, enabled=1,
        priority=CASE WHEN enabled=0 AND excluded.priority!='' THEN excluded.priority ELSE priority END,
        due=CASE WHEN enabled=0 THEN 0 ELSE due END WHERE owner=excluded.owner`)
      .run(item, owner, credential, priority)
  }

  token(rule: RelistRule) {
    const data = Buffer.from(rule.credential, 'base64')
    const cipher = createDecipheriv('aes-256-gcm', this.key, data.subarray(0, 12))
    cipher.setAAD(Buffer.from(rule.owner))
    cipher.setAuthTag(data.subarray(12, 28))
    return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString('utf8')
  }

  claim(now: number) {
    return this.db.prepare(`UPDATE rules SET lease=?, leaseUntil=? WHERE item=(
      SELECT item FROM rules WHERE enabled=1 AND due<=? AND leaseUntil<=? ORDER BY due, item LIMIT 1
    ) RETURNING *`).get(randomUUID(), now + 90_000, now, now) as unknown as RelistRule | undefined
  }

  finish(rule: RelistRule, delay: number, notice = '') {
    this.db.prepare("UPDATE rules SET due=?, notice=?, lease='', leaseUntil=0 WHERE item=? AND lease=?")
      .run(Date.now() + delay, notice, rule.item, rule.lease)
  }

  disable(item: string, owner: string) {
    const result = this.db.prepare(`UPDATE rules SET enabled=0, credential='', lease='', leaseUntil=0, notice='' WHERE item=? AND owner=?
      AND (leaseUntil<=? OR (uncertain=0 AND lease NOT LIKE 'manual-%'))`).run(item, owner, Date.now())
    if (!result.changes && this.rule(item)?.owner === owner) throw createError({ statusCode: 409, message: 'Операция уже выполняется. Повторите через несколько секунд.' })
  }

  published(rule: RelistRule, id: string, priority: string, optionId: string, period: number | null, sale: string, notice: string, due: number) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const current = this.rule(rule.item)
      if (current?.lease === rule.lease) {
        this.db.prepare(`UPDATE rules SET priority=?, optionId=?, period=?, lastSale=?, uncertain=0,
          notice=?, due=?, lease='', leaseUntil=0 WHERE item=?`).run(priority, optionId, period, sale, notice, due, rule.item)
        if (id !== rule.item) {
          this.db.prepare(`INSERT INTO rules(item, owner, credential, priority, optionId, period, notice, due)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(item) DO NOTHING`)
            .run(id, rule.owner, current.credential, priority, optionId, period, notice, due)
          this.disable(rule.item, rule.owner)
        }
      }
      this.db.exec('COMMIT')
    } catch (error) { this.db.exec('ROLLBACK'); throw error }
  }
}

let store: RelistStore | undefined
export function relistStore() {
  const directory = useRuntimeConfig().relistDirectory || join(process.env.LOCALAPPDATA || process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'playerok-nuxt', 'relisting')
  return store ??= new RelistStore(directory)
}
