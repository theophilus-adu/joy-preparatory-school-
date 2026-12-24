import { idb } from './idb'
import { seal, unseal, type Sealed } from './seal'

export type QueuedBody = unknown | { __form: [string, string][] }

export interface QueuedWrite {
  id: string
  scope: string
  method: 'post' | 'put' | 'patch' | 'delete'
  url: string
  body?: QueuedBody
  idemKey: string
  label: string
  queuedAt: string
  attempts: number
  refused?: { message: string; at: string }
}

interface Row {
  id: string
  scope: string
  queuedAt: string
  sealed: Sealed
  refused?: boolean
}

export async function enqueue(op: QueuedWrite) {
  const row: Row = { id: op.id, scope: op.scope, queuedAt: op.queuedAt, sealed: await seal(op), refused: !!op.refused }
  await idb.put('queue', op.id, row)
}

export async function listQueue(scope: string): Promise<QueuedWrite[]> {
  const keys = await idb.keys('queue')
  const rows: Row[] = []
  for (const key of keys) {
    const row = await idb.get<Row>('queue', key)
    if (row && row.scope === scope) rows.push(row)
  }
  rows.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
  const ops: QueuedWrite[] = []
  for (const row of rows) {
    try {
      ops.push(await unseal<QueuedWrite>(row.sealed))
    } catch {
      await idb.delete('queue', row.id)
    }
  }
  return ops
}

export async function countQueue(scope: string): Promise<number> {
  let count = 0
  for (const key of await idb.keys('queue')) {
    const row = await idb.get<Row>('queue', key)
    if (row && row.scope === scope && !row.refused) count += 1
  }
  return count
}

export async function removeQueued(id: string) {
  await idb.delete('queue', id)
}

export async function updateQueued(op: QueuedWrite) {
  await enqueue(op)
}

export async function clearQueue(scope: string) {
  for (const key of await idb.keys('queue')) {
    const row = await idb.get<Row>('queue', key)
    if (row && row.scope === scope) await idb.delete('queue', key)
  }
}

export async function serialiseBody(body: unknown): Promise<{ ok: true; body: QueuedBody } | { ok: false }> {
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const pairs: [string, string][] = []
    for (const [name, value] of body.entries()) {
      if (typeof value !== 'string') return { ok: false }
      pairs.push([name, value])
    }
    return { ok: true, body: { __form: pairs } }
  }
  return { ok: true, body }
}

export function restoreBody(body: QueuedBody): unknown {
  if (body && typeof body === 'object' && '__form' in body) {
    const form = new FormData()
    for (const [name, value] of (body as { __form: [string, string][] }).__form) form.append(name, value)
    return form
  }
  return body
}
