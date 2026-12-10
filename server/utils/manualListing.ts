import { randomUUID } from 'node:crypto'
import type { H3Event } from 'h3'
import { gql, listingWorkerGql, sessionToken } from './upstream'
import { relistStore } from './relistStore'

// Fence an enrolled listing against its worker while the seller changes its state.
export async function manualListingChange<T>(event: H3Event, id: string, operation: () => Promise<T>,
  result: (data: T) => { stop?: boolean; id?: string; priority?: string; optionId?: string } | undefined, publishing = false) {
  const store = relistStore()
  const rule = store.rule(id)
  if (!rule?.enabled || !sessionToken(event)) return operation()
  const { viewer } = await gql<{ viewer?: { id: string } }>('viewer', {}, event)
  if (rule.owner !== viewer?.id) return operation()
  const lease = 'manual-' + randomUUID()
  const locked = store.db.prepare(`UPDATE rules SET lease=?, leaseUntil=? WHERE item=? AND owner=?
    AND (leaseUntil<=? OR (uncertain=0 AND lease NOT LIKE 'manual-%'))`)
    .run(lease, Date.now() + 90_000, id, rule.owner, Date.now())
  if (!locked.changes) throw createError({ statusCode: 409, message: 'Товар уже обновляется. Повторите через несколько секунд.' })
  try {
    if (publishing) {
      const { item } = await listingWorkerGql<{ item?: { status: string } }>(sessionToken(event)!, 'item', { id })
      if (item?.status === 'SOLD') throw createError({ statusCode: 409, message: 'Для ручного размещения выключите «Оставлять в продаже»' })
    }
    const data = await operation()
    const updated = result(data)
    if (updated?.stop) store.db.prepare('DELETE FROM rules WHERE item=? AND lease=?').run(id, lease)
    else if (updated?.id) store.db.prepare(`UPDATE rules SET item=?, priority=?, optionId=?, period=NULL, uncertain=0, notice='' WHERE item=? AND lease=?`)
      .run(updated.id, updated.priority || rule.priority, updated.optionId || '', id, lease)
    return data
  } finally {
    store.db.prepare("UPDATE rules SET lease='', leaseUntil=0 WHERE lease=?").run(lease)
  }
}
