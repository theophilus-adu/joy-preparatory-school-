'use client'

import { useState } from 'react'
import { Logo } from './logo'
import { Button, Field } from './ui'
import { call } from '@/lib/use-api'

type Dates = { start: string; end: string }

function defaults(): { year: string; terms: Dates[] } {
  const now = new Date()
  const first = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1
  const second = first + 1
  return {
    year: `${first}/${second}`,
    terms: [
      { start: `${first}-09-07`, end: `${first}-12-18` },
      { start: `${second}-01-11`, end: `${second}-04-02` },
      { start: `${second}-04-26`, end: `${second}-07-23` },
    ],
  }
}

export function FirstRunSetup({
  role,
  name,
  onDone,
  onSignOut,
}: {
  role: string
  name: string
  onDone: () => void
  onSignOut: () => void
}) {
  const initial = defaults()
  const [year, setYear] = useState(initial.year)
  const [terms, setTerms] = useState<Dates[]>(initial.terms)
  const [currentTerm, setCurrentTerm] = useState(1)
  const [standard, setStandard] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (role !== 'proprietor') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
        <Logo className="h-12 w-12" />
        <h1 className="text-xl font-semibold text-ink-950">The school is not set up yet</h1>
        <p className="max-w-sm text-sm text-ink-600">{name}, the proprietor needs to sign in and finish the first-time setup before staff can use the portal.</p>
        <Button variant="secondary" onClick={onSignOut}>Sign out</Button>
      </div>
    )
  }

  const setTerm = (index: number, key: keyof Dates, value: string) =>
    setTerms((rows) => rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{4}\/\d{4}$/.test(year)) return setError('Write the academic year like 2026/2027')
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
    setSaving(true)
    const result = await call('post', '/api/setup/first-run', {
      academicYear: year,
      terms: filled,
      currentTerm,
      standardStructure: standard,
    })
    setSaving(false)
    if (!result.ok) return setError(result.message)
    onDone()
  }

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <form onSubmit={submit} className="mx-auto w-full max-w-2xl rounded-lg border border-ink-200 bg-surface p-6 shadow-card sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <Logo className="h-10 w-10" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink-950">Set up your school</h1>
            <p className="text-sm text-ink-500">Signed in as {name}</p>
          </div>
        </div>

        <h2 className="mb-3 text-[15px] font-semibold text-ink-950">Academic year and terms</h2>
        <Field label="Academic year" className="max-w-[12rem]">
          <input className="input tabular-nums" value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026/2027" required />
        </Field>
        <div className="mt-4 space-y-3">
          {terms.map((row, i) => (
            <div key={i} className="grid items-end gap-3 sm:grid-cols-[5rem_1fr_1fr]">
              <p className="pb-2 text-sm font-semibold text-ink-950">Term {i + 1}</p>
              <Field label="Starts">
                <input className="input" type="date" value={row.start} onChange={(e) => setTerm(i, 'start', e.target.value)} required={i === 0} />
              </Field>
              <Field label="Ends">
                <input className="input" type="date" value={row.end} onChange={(e) => setTerm(i, 'end', e.target.value)} required={i === 0} />
              </Field>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-500">Leave Term 2 or Term 3 empty if the dates are not known yet. They get provisional dates that you can change in Settings.</p>
        <Field label="Current term" className="mt-4 max-w-[12rem]">
          <select className="input" value={currentTerm} onChange={(e) => setCurrentTerm(Number(e.target.value))}>
            <option value={1}>Term 1</option>
            <option value={2}>Term 2</option>
            <option value={3}>Term 3</option>
          </select>
        </Field>

        <label className="mt-6 flex items-start gap-3 text-sm text-ink-800">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={standard} onChange={(e) => setStandard(e.target.checked)} />
          <span>Create the standard classes (Creche to JHS 3), houses and subjects. You can change them later.</span>
        </label>

        {error && (
          <p role="alert" className="mt-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          <Button type="button" variant="ghost" onClick={onSignOut}>Sign out</Button>
          <Button write type="submit" disabled={saving}>
            {saving ? 'Setting up…' : 'Set up school'}
          </Button>
        </div>
      </form>
    </div>
  )
}
