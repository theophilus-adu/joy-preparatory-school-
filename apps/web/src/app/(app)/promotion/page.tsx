'use client'

import { ArrowRight, GraduationCap, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { YearOut } from '@/components/classroom/types'
import { useSetup } from '@/components/classroom/use-setup'
import { PromotionPreview, type Detail, type Summary } from '@/components/promotion/preview'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, PageHeader, Spinner, Toast } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'

interface Outcome {
  promoted: number
  graduated: number
  repeated: number
  skipped_already_done: number
  created_sections: string[]
}

export default function PromotionPage() {
  const setup = useSetup()
  const [yearId, setYearId] = useState('')
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [summary, setSummary] = useState<Summary | null>(null)
  const [repeat, setRepeat] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<'run' | 'undo' | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const currentYear = setup.current?.academic_year?.id
  useEffect(() => {
    if (!yearId && currentYear) setYearId(String(currentYear))
  }, [currentYear, yearId])

  const years = useApi<YearOut[]>('/setup/academic-years').data ?? []

  const sectionIds = useMemo(() => [...picked].sort((a, b) => a - b), [picked])

  const toggleSection = (id: number) => {
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setSummary(null)
    setOutcome(null)
  }

  const preview = async () => {
    setBusy(true)
    setError('')
    setOutcome(null)
    const result = await call<Summary>('post', '/students/promotion', {
      academic_year_id: Number(yearId),
      section_ids: sectionIds,
      exclude_student_ids: [],
      dry_run: true,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSummary(result.data)
    setRepeat(new Set())
  }

  const counts = useMemo(() => {
    const details: Detail[] = summary?.details ?? []
    const graduating = details.filter((d) => d.outcome === 'graduated').length
    const repeating = details.filter((d) => repeat.has(d.student_id) && d.outcome !== 'graduated').length
    return { total: details.length, graduating, repeating, promoting: details.length - graduating - repeating }
  }, [summary, repeat])

  const run = async () => {
    setConfirm(null)
    setBusy(true)
    setError('')
    const result = await call<Outcome>('post', '/students/promotion', {
      academic_year_id: Number(yearId),
      section_ids: sectionIds,
      exclude_student_ids: [...repeat],
      dry_run: false,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setOutcome(result.data)
    setSummary(null)
    setRepeat(new Set())
    setToast('Promotion complete')
  }

  const undo = async () => {
    setConfirm(null)
    setBusy(true)
    setError('')
    const result = await call<{ reverted: number }>('post', '/students/promotion/undo', {
      academic_year_id: Number(yearId),
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setOutcome(null)
    setSummary(null)
    setToast(`${result.data.reverted} pupils returned to their classes`)
  }

  if (setup.loading && !setup.classes.length) return <Loading rows={5} />
  if (setup.error) return <ErrorNote message={setup.error} onRetry={setup.reload} />

  return (
    <>
      <PageHeader
        title="Promotion"
        actions={
          <Button variant="secondary" disabled={!yearId || busy} onClick={() => setConfirm('undo')}>
            <Undo2 className="h-4 w-4" /> Undo promotion
          </Button>
        }
      />

      <div className="space-y-5">
        <Card>
          <CardHeader title="Classes to promote" />
          <div className="space-y-4 px-5 pb-5">
            <Field label="Academic year" className="max-w-xs">
              <select className="input" value={yearId} onChange={(e) => { setYearId(e.target.value); setSummary(null); setOutcome(null) }}>
                <option value="" disabled>Choose a year…</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}{y.is_current ? ' (current)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="label !mb-0">Sections</span>
                <button
                  type="button"
                  className="text-[13px] font-semibold text-gold-600 hover:underline"
                  onClick={() => {
                    setPicked(picked.size === setup.sections.length ? new Set() : new Set(setup.sections.map((s) => s.id)))
                    setSummary(null)
                  }}
                >
                  {picked.size === setup.sections.length ? 'Clear' : 'Select all'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Sections">
                {setup.sections.map((s) => (
                  <label
                    key={s.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-gold-400/40 ${
                      picked.has(s.id) ? 'border-gold-400 bg-gold-50 text-ink-950' : 'border-ink-200 bg-surface text-ink-700 hover:bg-ink-50'
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={picked.has(s.id)} onChange={() => toggleSection(s.id)} />
                    {s.full_name}
                  </label>
                ))}
              </div>
            </div>
            {error && <ErrorNote message={error} />}
            <Button onClick={preview} disabled={!yearId || busy || picked.size === 0}>
              {busy && !confirm ? <Spinner className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />} Preview
            </Button>
          </div>
        </Card>

        {summary && summary.details.length === 0 && (
          <Card>
            <EmptyState
              icon={<GraduationCap className="h-6 w-6" />}
              title={summary.skipped_already_done > 0 ? 'Already promoted' : 'No pupils to promote'}
            />
          </Card>
        )}

        {summary && summary.details.length > 0 && (
          <PromotionPreview
            summary={summary}
            repeat={repeat}
            onToggle={(id) =>
              setRepeat((prev) => {
                const next = new Set(prev)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })
            }
            counts={counts}
            onRun={() => setConfirm('run')}
            busy={busy}
          />
        )}

        {outcome && (
          <Card>
            <CardHeader title="Result" />
            <div className="flex flex-wrap gap-2 px-5 pb-5">
              <Badge tone="green">{outcome.promoted} promoted</Badge>
              <Badge tone="blue">{outcome.graduated} graduated</Badge>
              <Badge tone="amber">{outcome.repeated} repeating</Badge>
              {outcome.skipped_already_done > 0 && <Badge>{outcome.skipped_already_done} already done</Badge>}
              {outcome.created_sections.map((s) => (
                <Badge key={s} tone="dark">New: {s}</Badge>
              ))}
            </div>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={confirm === 'run'}
        title="Run promotion?"
        confirmLabel="Promote"
        onCancel={() => setConfirm(null)}
        onConfirm={run}
      >
        <div className="flex flex-wrap gap-2">
          <Badge tone="green">{counts.promoting} promoted</Badge>
          <Badge tone="blue">{counts.graduating} graduate</Badge>
          <Badge tone="amber">{counts.repeating} repeat</Badge>
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'undo'}
        title="Undo promotion?"
        confirmLabel="Undo"
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={undo}
      >
        <p className="text-sm text-ink-700">Every pupil promoted for this year returns to their previous class, and graduates become active again.</p>
      </ConfirmDialog>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
