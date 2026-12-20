'use client'

import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, CardHeader, Field, Modal } from '@/components/ui'
import { useStore } from '@/lib/store'
import { call } from '@/lib/use-api'

type Dates = { start: string; end: string }

function suggest(current: string) {
  const first = Number(current.split('/')[1]) || new Date().getFullYear() + 1
  return {
    year: `${first}/${first + 1}`,
    terms: [
      { start: `${first}-09-06`, end: `${first}-12-17` },
      { start: `${first + 1}-01-10`, end: `${first + 1}-04-01` },
      { start: `${first + 1}-04-25`, end: `${first + 1}-07-22` },
    ] as Dates[],
  }
}

export function NewYear({ onDone }: { onDone: (message: string) => void }) {
  const { data, refresh } = useStore()
  const initial = suggest(data.school.academicYear)
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(initial.year)
  const [terms, setTerms] = useState<Dates[]>(initial.terms)
  const [copyFees, setCopyFees] = useState(true)
  const [copyAllocations, setCopyAllocations] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const setTerm = (i: number, key: keyof Dates, value: string) => setTerms((rows) => rows.map((r, n) => (n === i ? { ...r, [key]: value } : r)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{4}\/\d{4}$/.test(year)) return setError('Write the academic year like 2027/2028')
    const filled: Dates[] = []
    for (let i = 0; i < 3; i += 1) {
      const { start, end } = terms[i]
      if (!start && !end) {
        if (i === 0) return setError('Fill in the dates for Term 1')
        for (let j = i + 1; j < 3; j += 1) if (terms[j].start || terms[j].end) return setError(`Fill in Term ${i + 1} before Term ${j + 1}`)
        break
      }
      if (!start || !end) return setError(`Fill in both dates for Term ${i + 1}, or leave both empty`)
      if (end <= start) return setError(`Term ${i + 1} must end after it starts`)
      if (i > 0 && start <= filled[i - 1].end) return setError(`Term ${i + 1} must start after Term ${i} ends (${filled[i - 1].end})`)
      filled.push({ start, end })
    }
    setBusy(true)
    const result = await call<{ academicYear: string; previousYear: string }>('post', '/api/setup/new-year', { academicYear: year, terms: filled, copyFees, copyAllocations })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setOpen(false)
    await refresh()
    onDone(`${result.data.academicYear} started. ${result.data.previousYear} is kept under Past years.`)
  }

  return (
    <>
      <Card>
        <CardHeader title="New academic year" description={`${data.school.academicYear} stays on record under Past years.`} />
        <div className="px-5 pb-5">
          <Button onClick={() => setOpen(true)}><CalendarPlus className="h-4 w-4" /> Start new year</Button>
        </div>
      </Card>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Start new academic year"
        description="Run Promotion first so pupils move up. Then set the new year here."
        wide
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Academic year" className="max-w-[12rem]">
            <input className="input tabular-nums" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2027/2028" required />
          </Field>
          {terms.map((row, i) => (
            <div key={i} className="grid items-end gap-3 sm:grid-cols-[5rem_1fr_1fr]">
              <p className="pb-2 text-sm font-semibold text-ink-950">Term {i + 1}</p>
              <Field label="Starts"><input className="input" type="date" value={row.start} onChange={(e) => setTerm(i, 'start', e.target.value)} required={i === 0} /></Field>
              <Field label="Ends"><input className="input" type="date" value={row.end} onChange={(e) => setTerm(i, 'end', e.target.value)} required={i === 0} /></Field>
            </div>
          ))}
          <p className="text-xs text-ink-500">Leave Term 2 or Term 3 empty if the dates are not known yet. They get provisional dates that you can change in Settings.</p>
          <label className="flex items-start gap-3 text-sm text-ink-800">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={copyFees} onChange={(e) => setCopyFees(e.target.checked)} />
            <span>Copy last year&apos;s fee structure. The accountant can change the amounts.</span>
          </label>
          <label className="flex items-start gap-3 text-sm text-ink-800">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={copyAllocations} onChange={(e) => setCopyAllocations(e.target.checked)} />
            <span>Copy teacher and subject allocations. The headteacher can change them.</span>
          </label>
          {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Starting…' : 'Start new year'}</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
