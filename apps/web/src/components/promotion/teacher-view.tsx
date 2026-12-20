'use client'

import { GraduationCap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, SaveBar } from '@/components/ui'
import { call } from '@/lib/use-api'
import { useUnsavedChanges } from '@/lib/use-unsaved-changes'
import { cn } from '@/lib/utils'
import { type Decision, type Overview, type Pupil, suggestsRepeat } from './types'

interface Choice {
  decision: Decision | null
  note: string
}

type Draft = Record<string, Choice>

function fromOverview(overview: Overview): Draft {
  const draft: Draft = {}
  for (const section of overview.sections) {
    for (const p of section.pupils) draft[p.studentId] = { decision: p.decision, note: p.note ?? '' }
  }
  return draft
}

function ChoiceButtons({ pupil, choice, final, onChange }: { pupil: Pupil; choice: Choice; final: boolean; onChange: (d: Decision) => void }) {
  const options: { value: Decision; label: string; on: string }[] = [
    { value: 'promote', label: final ? 'Graduate' : 'Move up', on: 'bg-emerald-50 text-emerald-800 ring-emerald-300' },
    { value: 'repeat', label: 'Repeat', on: 'bg-amber-50 text-amber-800 ring-amber-300' },
  ]
  return (
    <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto" role="radiogroup" aria-label={`Decision for ${pupil.name}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice.decision === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-[40px] rounded-lg px-4 py-1.5 text-sm font-medium ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
            choice.decision === o.value ? o.on : 'bg-ink-50 text-ink-600 ring-ink-200 hover:bg-ink-100 hover:text-ink-900',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function TeacherView({ overview, reload, toast }: { overview: Overview; reload: () => Promise<void> | void; toast: (m: string) => void }) {
  const savedKey = useMemo(() => JSON.stringify(fromOverview(overview)), [overview])
  const saved = useMemo(() => JSON.parse(savedKey) as Draft, [savedKey])
  const [draft, setDraft] = useState<Draft>(saved)
  const [busy, setBusy] = useState(false)

  useEffect(() => setDraft(saved), [saved])

  const dirty = useMemo(
    () => Object.entries(draft).some(([id, c]) => c.decision !== saved[id]?.decision || (c.decision === 'repeat' && c.note !== saved[id]?.note)),
    [draft, saved],
  )
  useUnsavedChanges(dirty)

  const setChoice = (id: string, patch: Partial<Choice>) => setDraft((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))

  const fillRest = (section: Overview['sections'][number]) =>
    setDraft((prev) => {
      const next = { ...prev }
      for (const p of section.pupils) if (!next[p.studentId].decision) next[p.studentId] = { ...next[p.studentId], decision: 'promote' }
      return next
    })

  const save = async () => {
    setBusy(true)
    for (const section of overview.sections) {
      const result = await call('put', '/api/promotion/recommendations', {
        sectionId: section.sectionId,
        decisions: section.pupils.map((p) => ({
          studentId: p.studentId,
          decision: draft[p.studentId].decision,
          note: draft[p.studentId].decision === 'repeat' ? draft[p.studentId].note.trim() || null : null,
        })),
      })
      if (!result.ok) {
        setBusy(false)
        toast(result.message)
        return
      }
    }
    await reload()
    setBusy(false)
    toast('Recommendations saved')
  }

  const unanswered = Object.values(draft).filter((c) => !c.decision).length
  const done = overview.completed.promoted + overview.completed.repeated + overview.completed.graduated

  if (!overview.sections.length) {
    return (
      <Card>
        {done > 0 ? (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title={`Promotion for ${overview.year.name} is done`}
            description="The headteacher has moved the pupils. Your class list now shows the new term’s pupils."
          />
        ) : (
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="You are not a form teacher"
            description="The class teacher decides who moves up. The headteacher can make you one on Allocations."
          />
        )}
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      {overview.sections.map((section) => (
        <Card key={section.sectionId}>
          <CardHeader
            title={section.name}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={section.isFinal ? 'blue' : 'gray'}>{section.nextClass ? `To ${section.nextClass}` : 'Final class'}</Badge>
                <Button variant="secondary" size="sm" onClick={() => fillRest(section)} disabled={section.pupils.every((p) => draft[p.studentId]?.decision)}>
                  {section.isFinal ? 'Graduate the rest' : 'Move the rest up'}
                </Button>
              </div>
            }
          />
          <ul className="divide-y divide-ink-100 border-t border-ink-100">
            {section.pupils.map((p) => {
              const choice = draft[p.studentId] ?? { decision: null, note: '' }
              const risk = suggestsRepeat(p)
              return (
                <li key={p.studentId} className="space-y-2 px-5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink-950">{p.name}</p>
                      <p className="text-xs text-ink-500">
                        <span className="font-mono">{p.indexNumber}</span>
                        {' · '}
                        {p.average !== null ? `Average ${p.average.toFixed(1)}${p.position ? ` · ${p.position} of ${p.classSize}` : ''}` : 'No marks entered'}
                      </p>
                    </div>
                    <ChoiceButtons pupil={p} choice={choice} final={section.isFinal} onChange={(decision) => setChoice(p.studentId, { decision })} />
                  </div>
                  {p.flags.some((f) => f.kind !== 'improved') && (
                    <div className="flex flex-wrap gap-1.5">
                      {p.flags
                        .filter((f) => f.kind !== 'improved')
                        .map((f) => (
                          <Badge key={f.kind + f.detail} tone={f.kind === 'repeat_risk' ? 'red' : 'amber'}>{f.detail}</Badge>
                        ))}
                    </div>
                  )}
                  {risk && !choice.decision && <p className="text-[13px] text-red-700">Marks suggest this pupil should repeat. Your decision stands.</p>}
                  {choice.decision === 'repeat' && (
                    <label className="block">
                      <span className="sr-only">Reason for repeating {p.name}</span>
                      <input
                        className="input"
                        maxLength={300}
                        placeholder="Reason for the headteacher (optional)"
                        value={choice.note}
                        onChange={(e) => setChoice(p.studentId, { note: e.target.value })}
                      />
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      ))}
      <SaveBar
        show={dirty}
        message="Recommendations not saved yet"
        detail={unanswered > 0 ? `${unanswered} pupil${unanswered === 1 ? '' : 's'} still without an answer` : 'Everyone has an answer.'}
        saveLabel="Save recommendations"
        onSave={save}
        saveDisabled={busy}
        onDiscard={() => setDraft(saved)}
      />
    </div>
  )
}
