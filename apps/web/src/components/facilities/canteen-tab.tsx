'use client'

import dynamic from 'next/dynamic'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button, Card, CardHeader, ErrorNote, Field, Loading, Modal, Segmented } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatDate, formatGHS, toISODate, todayISO } from '@/lib/utils'
import { DataBlock, Row, useAction, pupilName, type TabProps } from './shared'

const CanteenChart = dynamic(() => import('./canteen-chart'), { ssr: false, loading: () => <Loading rows={4} /> })

const MEALS = ['breakfast', 'lunch', 'snack'] as const

interface MenuEntry {
  menu_date: string
  meal: string
  description: string
  price: number | null
}

interface ServedRow {
  date: string
  meal: string
  served: number
}

interface Section {
  id: number
  full_name: string
}

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

function mondayOf(iso: string) {
  const d = new Date(`${iso}T00:00:00`)
  const offset = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - offset)
  return toISODate(d)
}

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function MenuDialog({ date, meal, current, onClose, onSaved }: { date: string; meal: string; current: MenuEntry | undefined; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [description, setDescription] = useState(current?.description ?? '')
  const [price, setPrice] = useState(current?.price != null ? String(current.price) : '')

  const save = async () => {
    const cost = price.trim() === '' ? null : Number(price)
    if (description.trim().length < 3) return setError('Describe the meal.')
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) return setError('The price cannot be negative.')
    const result = await run(() => call('put', '/canteen/menu', { menu_date: date, meal, description: description.trim(), price: cost }), 'Menu saved')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title={`${cap(meal)} · ${formatDate(date)}`} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Meal"><input className="input" value={description} maxLength={255} onChange={(e) => setDescription(e.target.value)} /></Field>
        <Field label="Price (GHS)" optional><input className="input tabular-nums" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function MenuView() {
  const [start, setStart] = useState(() => mondayOf(todayISO()))
  const end = addDays(start, 6)
  const menu = useApi<MenuEntry[]>('/canteen/menu', { start, end })
  const [editing, setEditing] = useState<{ date: string; meal: string } | null>(null)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const find = (date: string, meal: string) => (menu.data ?? []).find((m) => m.menu_date === date && m.meal === meal)

  return (
    <Card>
      <CardHeader
        title="Weekly menu"
        action={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><ChevronLeft className="h-4 w-4" /></Button>
            <span className="min-w-36 text-center text-sm tabular-nums text-ink-700">{formatDate(start)} – {formatDate(end)}</span>
            <Button variant="secondary" size="sm" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        }
      />
      <DataBlock loading={menu.loading && !menu.data} error={menu.error} onRetry={menu.reload}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-y border-ink-200 bg-ink-50"><th className="th">Day</th>{MEALS.map((m) => <th key={m} className="th">{cap(m)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {days.map((day) => (
                <tr key={day}>
                  <td className="td font-medium text-ink-950">{new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                  {MEALS.map((meal) => {
                    const entry = find(day, meal)
                    return (
                      <td key={meal} className="td whitespace-normal">
                        <button
                          onClick={() => setEditing({ date: day, meal })}
                          className="w-full min-w-28 rounded px-2 py-1.5 text-left text-sm hover:bg-ink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
                          aria-label={`${cap(meal)} on ${formatDate(day)}`}
                        >
                          {entry ? (
                            <>
                              <span className="block text-ink-950">{entry.description}</span>
                              {entry.price != null && <span className="text-xs text-ink-500">{formatGHS(entry.price)}</span>}
                            </>
                          ) : (
                            <span className="text-ink-400">Add</span>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataBlock>
      {editing && <MenuDialog date={editing.date} meal={editing.meal} current={find(editing.date, editing.meal)} onClose={() => setEditing(null)} onSaved={() => void menu.reload()} />}
    </Card>
  )
}

function ServeView({ directory }: Pick<TabProps, 'directory'>) {
  const sections = useApi<Section[]>('/setup/sections')
  const [sectionId, setSectionId] = useState('')
  const [meal, setMeal] = useState<string>('lunch')
  const [day, setDay] = useState(todayISO())
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const [result, setResult] = useState('')
  const { busy, error, setError, run } = useAction()

  const pupils = useMemo(() => directory.pupils.filter((p) => String(p.section_id) === sectionId), [directory.pupils, sectionId])

  const toggle = (id: number) =>
    setChosen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const submit = async () => {
    setResult('')
    if (chosen.size === 0) return setError('Tick at least one pupil.')
    if (day > todayISO()) return setError('You cannot record meals for a future date.')
    const response = await run<{ recorded: number; already_recorded: number }>(() => call('post', '/canteen/served', { student_ids: [...chosen], meal, served_on: day }))
    if (response.ok) {
      setResult(`${response.data.recorded} recorded${response.data.already_recorded ? `, ${response.data.already_recorded} already recorded` : ''}.`)
      setChosen(new Set())
    }
  }

  return (
    <Card>
      <CardHeader title="Meals served" />
      <div className="space-y-4 px-5 pb-5">
        {error && <ErrorNote message={error} />}
        {result && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{result}</p>}
        <Row>
          <Field label="Class">
            <select className="input" value={sectionId} onChange={(e) => { setSectionId(e.target.value); setChosen(new Set()) }}>
              <option value="">Choose a class…</option>
              {(sections.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Meal">
              <select className="input capitalize" value={meal} onChange={(e) => setMeal(e.target.value)}>
                {MEALS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </Field>
            <Field label="Date"><input type="date" className="input" max={todayISO()} value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          </div>
        </Row>
        {sectionId && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-ink-600">{chosen.size} of {pupils.length} ticked</p>
              <Button variant="ghost" size="sm" onClick={() => setChosen(chosen.size === pupils.length ? new Set() : new Set(pupils.map((p) => p.id)))}>{chosen.size === pupils.length ? 'Clear all' : 'Tick all'}</Button>
            </div>
            <ul className="grid max-h-80 gap-1 overflow-y-auto rounded-md border border-ink-200 p-2 sm:grid-cols-2">
              {pupils.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm hover:bg-ink-50">
                    <input type="checkbox" checked={chosen.has(p.id)} onChange={() => toggle(p.id)} />
                    <span className="truncate text-ink-950">{pupilName(p)}</span>
                  </label>
                </li>
              ))}
              {pupils.length === 0 && <li className="px-2 py-2 text-sm text-ink-500">No active pupils in this class.</li>}
            </ul>
            <Button write onClick={submit} disabled={busy || chosen.size === 0}>{busy ? 'Saving…' : 'Record meals'}</Button>
          </>
        )}
      </div>
    </Card>
  )
}

function ReportView() {
  const [start, setStart] = useState(() => addDays(todayISO(), -6))
  const [end, setEnd] = useState(todayISO())
  const valid = start <= end
  const report = useApi<ServedRow[]>(valid ? '/canteen/report' : null, { start, end })

  const { points, meals, total } = useMemo(() => {
    const rows = report.data ?? []
    const mealSet = [...new Set(rows.map((r) => r.meal))].sort()
    const byDay = new Map<string, Record<string, number>>()
    for (const r of rows) byDay.set(r.date, { ...(byDay.get(r.date) ?? {}), [cap(r.meal)]: r.served })
    const list = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, counts]) => ({ day: formatDate(date), ...counts }))
    return { points: list, meals: mealSet.map(cap), total: rows.reduce((sum, r) => sum + r.served, 0) }
  }, [report.data])

  return (
    <Card>
      <CardHeader
        title="Meals report"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className="input w-auto" aria-label="From" max={end} value={start} onChange={(e) => setStart(e.target.value)} />
            <input type="date" className="input w-auto" aria-label="To" min={start} max={todayISO()} value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        }
      />
      {!valid ? (
        <div className="px-5 pb-5"><ErrorNote message="The start date must not be after the end date." /></div>
      ) : (
        <DataBlock loading={report.loading && !report.data} error={report.error} onRetry={report.reload} empty={points.length === 0 ? { title: 'No meals recorded in this period' } : null}>
          <p className="px-5 pb-2 text-sm text-ink-600"><span className="font-semibold tabular-nums text-ink-950">{total}</span> meals served</p>
          <div className="h-64 px-2 pb-4"><CanteenChart data={points} meals={meals} /></div>
          <div className="overflow-x-auto px-5 pb-5">
            <table className="w-full" aria-label="Meals served by day">
              <thead>
                <tr className="border-y border-ink-200 bg-ink-50">
                  <th className="th">Day</th>
                  {meals.map((m) => <th key={m} className="th text-right">{m}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {points.map((point) => (
                  <tr key={point.day}>
                    <td className="td font-medium text-ink-950">{point.day}</td>
                    {meals.map((m) => <td key={m} className="td text-right tabular-nums">{Number((point as Record<string, string | number>)[m] ?? 0)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataBlock>
      )}
    </Card>
  )
}

export function CanteenTab({ directory }: TabProps) {
  const [view, setView] = useState<'menu' | 'serve' | 'report'>('menu')
  return (
    <div className="space-y-4">
      <Segmented value={view} onChange={setView} options={[['menu', 'Menu'], ['serve', 'Serve'], ['report', 'Report']]} />
      {view === 'menu' && <MenuView />}
      {view === 'serve' && <ServeView directory={directory} />}
      {view === 'report' && <ReportView />}
    </div>
  )
}
