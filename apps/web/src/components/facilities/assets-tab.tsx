'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, ErrorNote, Field, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDate, formatGHS, todayISO } from '@/lib/utils'
import { blankToNull, DataBlock, Row, SearchBox, useAction, useDebounced } from './shared'

const CONDITIONS = ['new', 'good', 'fair', 'poor', 'broken'] as const
type Condition = (typeof CONDITIONS)[number]

interface Asset {
  id: number
  tag: string
  name: string
  category: string | null
  quantity: number
  location: string | null
  condition: Condition
  purchase_date: string | null
  cost: number | null
  assigned_to: string | null
  is_active: boolean
}

const TONE: Record<Condition, 'green' | 'amber' | 'red'> = { new: 'green', good: 'green', fair: 'amber', poor: 'red', broken: 'red' }

function AssetDialog({ asset, onClose, onSaved }: { asset: Asset | null; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [tag, setTag] = useState(asset?.tag ?? '')
  const [name, setName] = useState(asset?.name ?? '')
  const [category, setCategory] = useState(asset?.category ?? '')
  const [quantity, setQuantity] = useState(String(asset?.quantity ?? 1))
  const [location, setLocation] = useState(asset?.location ?? '')
  const [condition, setCondition] = useState<Condition>(asset?.condition ?? 'good')
  const [purchased, setPurchased] = useState(asset?.purchase_date ?? '')
  const [cost, setCost] = useState(asset?.cost != null ? String(asset.cost) : '')
  const [assigned, setAssigned] = useState(asset?.assigned_to ?? '')

  const save = async () => {
    const qty = Number(quantity)
    const price = cost.trim() === '' ? null : Number(cost)
    if (!tag.trim()) return setError('Enter the asset tag.')
    if (name.trim().length < 2) return setError('Enter the asset name.')
    if (!Number.isInteger(qty) || qty < 0) return setError('Quantity must be a whole number, zero or more.')
    if (price !== null && (!Number.isFinite(price) || price < 0)) return setError('Cost cannot be negative.')
    if (purchased && purchased > todayISO()) return setError('The purchase date cannot be in the future.')
    const body = {
      tag: tag.trim(),
      name: name.trim(),
      category: blankToNull(category),
      quantity: qty,
      location: blankToNull(location),
      condition,
      purchase_date: purchased || null,
      cost: price,
      assigned_to: blankToNull(assigned),
    }
    const result = await run(
      () => (asset ? call('put', `/inventory/assets/${asset.id}`, body) : call('post', '/inventory/assets', body)),
      asset ? 'Asset updated' : 'Asset added',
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
      title={asset ? 'Edit asset' : 'New asset'}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save asset'}</Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Row>
          <Field label="Tag"><input className="input" value={tag} maxLength={40} onChange={(e) => setTag(e.target.value)} /></Field>
          <Field label="Name"><input className="input" value={name} maxLength={160} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Category" optional><input className="input" value={category} maxLength={80} onChange={(e) => setCategory(e.target.value)} /></Field>
          <Field label="Quantity"><input className="input tabular-nums" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
          <Field label="Location" optional><input className="input" value={location} maxLength={80} onChange={(e) => setLocation(e.target.value)} /></Field>
          <Field label="Condition">
            <select className="input capitalize" value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
              {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Purchase date" optional><input type="date" className="input" max={todayISO()} value={purchased} onChange={(e) => setPurchased(e.target.value)} /></Field>
          <Field label="Cost (GHS)" optional><input className="input tabular-nums" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
          <Field label="Assigned to" optional><input className="input" value={assigned} maxLength={120} onChange={(e) => setAssigned(e.target.value)} /></Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

export function AssetsTab({ onChanged }: { onChanged: () => void }) {
  const [q, setQ] = useState('')
  const [condition, setCondition] = useState('')
  const debounced = useDebounced(q)
  const assets = useApi<Asset[]>('/inventory/assets', { q: debounced, condition })
  const [editing, setEditing] = useState<Asset | 'new' | null>(null)
  const [retiring, setRetiring] = useState<Asset | null>(null)
  const [retireError, setRetireError] = useState('')
  const { run } = useAction()

  const refresh = () => {
    void assets.reload()
    onChanged()
  }

  const retire = async () => {
    if (!retiring) return
    const result = await run(() => call('post', `/inventory/assets/${retiring.id}/retire`), 'Asset retired')
    if (!result.ok) return setRetireError(result.message)
    setRetiring(null)
    setRetireError('')
    refresh()
  }

  return (
    <Card>
      <CardHeader
        title="Assets"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchBox value={q} onChange={setQ} label="Search assets" />
            <select className="input w-auto capitalize" aria-label="Condition" value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">Any condition</option>
              {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New asset</Button>
          </div>
        }
      />
      <DataBlock
        loading={assets.loading && !assets.data}
        error={assets.error}
        onRetry={assets.reload}
        empty={(assets.data ?? []).length === 0 ? { title: 'No assets yet', action: <Button onClick={() => setEditing('new')}>New asset</Button> } : null}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-y border-ink-200 bg-ink-50">
                <th className="th">Tag</th><th className="th">Asset</th><th className="th text-right">Qty</th><th className="th">Location</th><th className="th">Condition</th><th className="th">Assigned to</th><th className="th text-right">Cost</th><th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {(assets.data ?? []).map((a) => (
                <tr key={a.id}>
                  <td className="td tabular-nums">{a.tag}</td>
                  <td className="td font-medium text-ink-950">
                    {a.name}
                    {a.purchase_date && <span className="ml-2 text-xs font-normal text-ink-500">{formatDate(a.purchase_date)}</span>}
                  </td>
                  <td className="td text-right tabular-nums">{a.quantity}</td>
                  <td className="td">{a.location ?? '—'}</td>
                  <td className="td"><Badge tone={TONE[a.condition]} className="capitalize">{a.condition}</Badge></td>
                  <td className="td">{a.assigned_to ?? '—'}</td>
                  <td className="td text-right tabular-nums">{a.cost != null ? formatGHS(a.cost) : '—'}</td>
                  <td className="td text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setEditing(a)}>Edit</Button>
                      <Button variant="ghost" size="sm" onClick={() => setRetiring(a)}>Retire</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataBlock>
      {editing && <AssetDialog asset={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
      <ConfirmDialog
        open={retiring !== null}
        danger
        title="Retire this asset?"
        confirmLabel="Retire asset"
        onConfirm={retire}
        onCancel={() => { setRetiring(null); setRetireError('') }}
      >
        <p className="text-sm text-ink-700">{retiring?.name} ({retiring?.tag}) leaves the active list. This is recorded in the audit log.</p>
        {retireError && <div className="mt-3"><ErrorNote message={retireError} /></div>}
      </ConfirmDialog>
    </Card>
  )
}
