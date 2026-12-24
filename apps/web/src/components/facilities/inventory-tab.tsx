'use client'

import { History, Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ErrorNote, Field, Loading, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDateTime } from '@/lib/utils'
import { blankToNull, DataBlock, Row, SearchBox, useAction, useDebounced } from './shared'

type Store = 'lab' | 'stock' | 'canteen'

interface Item {
  id: number
  store: Store
  name: string
  category: string | null
  unit: string
  quantity: number
  reorder_level: number
  location: string | null
  notes: string | null
  low_stock: boolean
}

interface Movement {
  id: number
  change: number
  reason: string
  quantity_after: number
  at: string
}

const STORES: { key: Store | ''; label: string }[] = [
  { key: '', label: 'All stores' },
  { key: 'lab', label: 'Laboratory' },
  { key: 'stock', label: 'General stock' },
  { key: 'canteen', label: 'Canteen' },
]

const STORE_LABEL: Record<Store, string> = { lab: 'Laboratory', stock: 'General stock', canteen: 'Canteen' }

function ItemDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [store, setStore] = useState<Store>('stock')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [unit, setUnit] = useState('piece')
  const [quantity, setQuantity] = useState('0')
  const [reorder, setReorder] = useState('0')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')

  const save = async () => {
    const qty = Number(quantity)
    const level = Number(reorder)
    if (name.trim().length < 2) return setError('Enter the item name.')
    if (!unit.trim()) return setError('Enter the unit, for example box or litre.')
    if (!Number.isFinite(qty) || qty < 0) return setError('Quantity cannot be negative.')
    if (!Number.isFinite(level) || level < 0) return setError('Reorder level cannot be negative.')
    const result = await run(
      () =>
        call('post', '/inventory/items', {
          store,
          name: name.trim(),
          category: blankToNull(category),
          unit: unit.trim(),
          quantity: qty,
          reorder_level: level,
          location: blankToNull(location),
          notes: blankToNull(notes),
        }),
      'Item added',
    )
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="New item"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save item'}</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Row>
          <Field label="Store">
            <select className="input" value={store} onChange={(e) => setStore(e.target.value as Store)}>
              <option value="stock">General stock</option>
              <option value="lab">Laboratory</option>
              <option value="canteen">Canteen</option>
            </select>
          </Field>
          <Field label="Name">
            <input className="input" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Category" optional>
            <input className="input" value={category} maxLength={80} onChange={(e) => setCategory(e.target.value)} />
          </Field>
          <Field label="Unit">
            <input className="input" value={unit} maxLength={30} onChange={(e) => setUnit(e.target.value)} />
          </Field>
          <Field label="Opening quantity">
            <input className="input tabular-nums" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Reorder level">
            <input className="input tabular-nums" inputMode="decimal" value={reorder} onChange={(e) => setReorder(e.target.value)} />
          </Field>
          <Field label="Location" optional>
            <input className="input" value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} />
          </Field>
          <Field label="Notes" optional>
            <input className="input" value={notes} maxLength={200} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function StockDialog({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const history = useApi<Movement[]>(`/inventory/items/${item.id}/movements`)
  const [direction, setDirection] = useState<'in' | 'out'>('in')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [current, setCurrent] = useState(item.quantity)

  const save = async () => {
    const qty = Number(amount)
    if (!Number.isFinite(qty) || qty <= 0) return setError('Enter a quantity greater than zero.')
    if (direction === 'out' && qty > current) return setError(`Only ${current} ${item.unit} in stock.`)
    if (reason.trim().length < 3) return setError('Give a short reason.')
    const result = await run<Item>(
      () => call<Item>('post', `/inventory/items/${item.id}/movements`, { change: direction === 'in' ? qty : -qty, reason: reason.trim() }),
      'Stock updated',
    )
    if (result.ok) {
      setCurrent(result.data.quantity)
      setAmount('')
      setReason('')
      onSaved()
      void history.reload()
    }
  }

  return (
    <Modal open onClose={onClose} title={item.name} wide>
      <div className="space-y-5">
        <p className="text-sm text-ink-600">
          In stock: <span className="font-semibold tabular-nums text-ink-950">{current} {item.unit}</span>
          {item.reorder_level > 0 && <span className="text-ink-500"> · reorder at {item.reorder_level}</span>}
        </p>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
          {error && <ErrorNote message={error} />}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Movement">
              <select className="input" value={direction} onChange={(e) => setDirection(e.target.value as 'in' | 'out')}>
                <option value="in">Stock received</option>
                <option value="out">Stock used or issued</option>
              </select>
            </Field>
            <Field label="Quantity">
              <input className="input tabular-nums" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Reason">
              <input className="input" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
          <Button write type="submit" disabled={busy}>{busy ? 'Saving…' : 'Record movement'}</Button>
        </form>
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-950"><History className="h-4 w-4" /> History</h3>
          {history.loading ? (
            <Loading rows={2} />
          ) : history.error ? (
            <ErrorNote message={history.error} onRetry={history.reload} />
          ) : (
            <div className="max-h-60 overflow-auto rounded-md border border-ink-200">
              <table className="w-full">
                <thead className="sticky top-0 bg-ink-50">
                  <tr><th className="th">When</th><th className="th text-right">Change</th><th className="th text-right">Balance</th><th className="th">Reason</th></tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {(history.data ?? []).map((m) => (
                    <tr key={m.id}>
                      <td className="td">{formatDateTime(m.at)}</td>
                      <td className={`td text-right tabular-nums font-semibold ${m.change < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{m.change > 0 ? `+${m.change}` : m.change}</td>
                      <td className="td text-right tabular-nums">{m.quantity_after}</td>
                      <td className="td whitespace-normal">{m.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}

export function InventoryTab({ onChanged }: { onChanged: () => void }) {
  const [store, setStore] = useState<Store | ''>('')
  const [q, setQ] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const debounced = useDebounced(q)
  const items = useApi<Item[]>('/inventory/items', { store, q: debounced, low_stock: lowOnly || undefined })
  const [adding, setAdding] = useState(false)
  const [moving, setMoving] = useState<Item | null>(null)

  const refresh = () => {
    void items.reload()
    onChanged()
  }

  return (
    <Card>
      <CardHeader
        title="Stock"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={q} onChange={setQ} label="Search items" />
            <select className="input w-auto" aria-label="Store" value={store} onChange={(e) => setStore(e.target.value as Store | '')}>
              {STORES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <label className="flex items-center gap-2 text-sm text-ink-700">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Low stock
            </label>
            <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> New item</Button>
          </div>
        }
      />
      <DataBlock
        loading={items.loading && !items.data}
        error={items.error}
        onRetry={items.reload}
        empty={(items.data ?? []).length === 0 ? { title: 'No items yet', action: <Button onClick={() => setAdding(true)}>New item</Button> } : null}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-y border-ink-200 bg-ink-50">
                <th className="th">Item</th><th className="th">Store</th><th className="th text-right">In stock</th><th className="th text-right">Reorder at</th><th className="th">Location</th><th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {(items.data ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="td font-medium text-ink-950">
                    {item.name}
                    {item.category && <span className="ml-2 text-xs font-normal text-ink-500">{item.category}</span>}
                  </td>
                  <td className="td">{STORE_LABEL[item.store]}</td>
                  <td className="td text-right tabular-nums">
                    {item.quantity} {item.unit} {item.low_stock && <Badge tone="red" className="ml-2">Low</Badge>}
                  </td>
                  <td className="td text-right tabular-nums">{item.reorder_level || '—'}</td>
                  <td className="td">{item.location ?? '—'}</td>
                  <td className="td text-right"><Button variant="secondary" size="sm" onClick={() => setMoving(item)}>Stock</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataBlock>
      {adding && <ItemDialog onClose={() => setAdding(false)} onSaved={refresh} />}
      {moving && <StockDialog item={moving} onClose={() => setMoving(null)} onSaved={refresh} />}
    </Card>
  )
}
