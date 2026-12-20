'use client'

import { ArrowRight, GraduationCap, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { YearOut } from '@/components/classroom/types'
import { RecommendationBoard } from '@/components/promotion/board'
import { PromotionPreview, type Detail, type PupilNote, type Summary } from '@/components/promotion/preview'
import { TeacherView } from '@/components/promotion/teacher-view'
import { type Overview, suggestsRepeat } from '@/components/promotion/types'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Field, Loading, PageHeader, Spinner, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import { call, useApi } from '@/lib/use-api'

interface Outcome {
  promoted: number
  graduated: number
  repeated: number
  skipped_already_done: number
  created_sections: string[]
}

export default function PromotionPage() {
  const { user } = useStore()
  const isTeacher = user?.role === 'teacher'
  const [yearId, setYearId] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [summary, setSummary] = useState<Summary | null>(null)
  const [repeat, setRepeat] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<'run' | 'undo' | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const years = useApi<YearOut[]>(isTeacher ? null : '/setup/academic-years').data ?? []
  const overview = useApi<Overview>(user ? '/api/promotion' : null, { yearId })

  const currentYear = overview.data?.year.id
  useEffect(() => {
    if (!yearId && currentYear) setYearId(currentYear)
  }, [currentYear, yearId])

  const sectionKey = (overview.data?.sections ?? []).map((s) => s.sectionId).join(',')
  useEffect(() => {
    setPicked(new Set(sectionKey ? sectionKey.split(',') : []))
  }, [sectionKey])

  const sectionIds = useMemo(() => [...picked].map(Number).sort((a, b) => a - b), [picked])

  const info = useMemo(() => {
    const map = new Map<number, PupilNote>()
    for (const section of overview.data?.sections ?? []) {
      for (const p of section.pupils) {
        map.set(Number(p.studentId), {
          note: p.note,
          risk: suggestsRepeat(p)?.detail ?? null,
          average: p.average,
          final: section.isFinal,
        })
      }
    }
    return map
  }, [overview.data])

  const toggleSection = (id: string) => {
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
      dry_run: true,
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setSummary(result.data)
    setRepeat(new Set(result.data.details.filter((d) => d.outcome === 'repeated').map((d) => d.student_id)))
  }

  const details = useMemo<Detail[]>(() => summary?.details ?? [], [summary])
  const counts = useMemo(() => {
    const repeating = details.filter((d) => repeat.has(d.student_id)).length
    const graduating = details.filter((d) => !repeat.has(d.student_id) && info.get(d.student_id)?.final).length
    const undecided = details.filter((d) => d.recommendation === null && !repeat.has(d.student_id)).length
    return { total: details.length, graduating, repeating, undecided, promoting: details.length - graduating - repeating }
  }, [details, repeat, info])

  const run = async () => {
    setConfirm(null)
    setBusy(true)
    setError('')
    const result = await call<Outcome>('post', '/students/promotion', {
      academic_year_id: Number(yearId),
      section_ids: sectionIds,
      exclude_student_ids: details.filter((d) => repeat.has(d.student_id) && d.recommendation !== 'repeat').map((d) => d.student_id),
      promote_anyway_ids: details.filter((d) => !repeat.has(d.student_id) && d.recommendation === 'repeat').map((d) => d.student_id),
      confirm_undecided: counts.undecided > 0,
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
    void overview.reload()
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
    void overview.reload()
  }

  if (!user || (overview.loading && !overview.data)) return <Loading rows={5} />
  if (overview.error) return <ErrorNote message={overview.error} onRetry={() => void overview.reload()} />
  const data = overview.data
  if (!data) return <Loading rows={5} />

  if (isTeacher) {
    return (
      <>
        <PageHeader title="Promotion" />
        <TeacherView overview={data} reload={() => overview.reload()} toast={setToast} />
        <Toast message={toast} onDone={() => setToast(null)} />
      </>
    )
  }

  const done = data.completed.promoted + data.completed.repeated + data.completed.graduated

  return (
    <>
      <PageHeader
        title="Promotion"
        actions={
          data.canRun ? (
            <Button variant="secondary" disabled={!yearId || busy || done === 0} onClick={() => setConfirm('undo')}>
              <Undo2 className="h-4 w-4" /> Undo promotion
            </Button>
          ) : undefined
        }
      />

      <div className="space-y-5">
        <Card>
          <div className="flex flex-wrap items-end gap-4 p-5">
            <Field label="Academic year" className="w-full max-w-xs">
              <select
                className="input"
                value={yearId}
                onChange={(e) => {
                  setYearId(e.target.value)
                  setSummary(null)
                  setOutcome(null)
                }}
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}{y.is_current ? ' (current)' : ''}
                  </option>
                ))}
              </select>
            </Field>
            {done > 0 && (
              <div className="flex flex-wrap gap-2 pb-2">
                <Badge tone="green">{data.completed.promoted} promoted</Badge>
                <Badge tone="blue">{data.completed.graduated} graduated</Badge>
                <Badge tone="amber">{data.completed.repeated} repeating</Badge>
              </div>
            )}
            {!data.canRun && (
              <p className="pb-2 text-sm text-ink-500">
                {data.hasHeadteacher ? 'The headteacher runs promotion. You can follow the class teachers’ answers here.' : 'Add a headteacher account so promotion has someone to run it.'}
              </p>
            )}
            {data.canRun && !data.hasHeadteacher && (
              <p className="pb-2 text-sm text-ink-500">There is no headteacher account, so you run promotion.</p>
            )}
          </div>
        </Card>

        {data.sections.length === 0 ? (
          <Card>
            <EmptyState
              icon={<GraduationCap className="h-6 w-6" />}
              title={done > 0 ? `Promotion for ${data.year.name} is done` : 'No pupils to promote'}
            />
          </Card>
        ) : (
          <RecommendationBoard overview={data} />
        )}

        {data.canRun && data.sections.length > 0 && (
          <Card>
            <CardHeader
              title="Classes to promote"
              action={
                <button
                  type="button"
                  className="text-[13px] font-semibold text-gold-600 hover:underline"
                  onClick={() => {
                    setPicked(picked.size === data.sections.length ? new Set() : new Set(data.sections.map((s) => s.sectionId)))
                    setSummary(null)
                  }}
                >
                  {picked.size === data.sections.length ? 'Clear' : 'Select all'}
                </button>
              }
            />
            <div className="space-y-4 px-5 pb-5">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Sections">
                {data.sections.map((s) => (
                  <label
                    key={s.sectionId}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-gold-400/40 ${
                      picked.has(s.sectionId) ? 'border-gold-400 bg-gold-50 text-ink-950' : 'border-ink-200 bg-surface text-ink-700 hover:bg-ink-50'
                    }`}
                  >
                    <input type="checkbox" className="sr-only" checked={picked.has(s.sectionId)} onChange={() => toggleSection(s.sectionId)} />
                    {s.name}
                    {s.answered < s.total && <span className="text-xs text-amber-700">{s.total - s.answered} unanswered</span>}
                  </label>
                ))}
              </div>
              {error && <ErrorNote message={error} />}
              <Button onClick={preview} disabled={!yearId || busy || picked.size === 0}>
                {busy && !confirm ? <Spinner className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />} Review
              </Button>
            </div>
          </Card>
        )}

        {summary && summary.details.length > 0 && (
          <PromotionPreview
            summary={summary}
            repeat={repeat}
            info={info}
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
        {error && !data.canRun && <ErrorNote message={error} />}
      </div>

      <ConfirmDialog
        open={confirm === 'run'}
        title="Run promotion?"
        confirmLabel="Promote"
        onCancel={() => setConfirm(null)}
        onConfirm={run}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="green">{counts.promoting} move up</Badge>
            <Badge tone="blue">{counts.graduating} graduate</Badge>
            <Badge tone="amber">{counts.repeating} repeat</Badge>
          </div>
          {counts.undecided > 0 && (
            <p className="text-sm text-red-700">
              {counts.undecided} pupil{counts.undecided === 1 ? ' has' : 's have'} no answer from the class teacher and will move up.
            </p>
          )}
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
