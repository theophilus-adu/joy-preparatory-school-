'use client'

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Badge, Card, CardHeader } from '@/components/ui'
import { cn } from '@/lib/utils'
import type { Overview, Pupil, SectionRow } from './types'

function status(section: SectionRow) {
  if (!section.formTeacher) return { tone: 'gray' as const, label: 'No form teacher' }
  if (section.answered === section.total) return { tone: 'green' as const, label: 'All answered' }
  if (section.answered === 0) return { tone: 'amber' as const, label: 'Waiting' }
  return { tone: 'amber' as const, label: `${section.total - section.answered} left` }
}

function PupilLine({ pupil, final }: { pupil: Pupil; final: boolean }) {
  return (
    <li className="space-y-1 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-ink-950">{pupil.name}</span>
          <span className="text-xs text-ink-500">
            <span className="font-mono">{pupil.indexNumber}</span>
            {pupil.average !== null ? ` · Average ${pupil.average.toFixed(1)}` : ''}
          </span>
        </span>
        {pupil.decision === 'promote' && <Badge tone="green">{final ? 'Graduate' : 'Move up'}</Badge>}
        {pupil.decision === 'repeat' && <Badge tone="amber">Repeat</Badge>}
        {pupil.decision === null && <Badge>No answer</Badge>}
      </div>
      {pupil.note && <p className="text-[13px] text-ink-700">“{pupil.note}”</p>}
      {pupil.flags.some((f) => f.kind === 'repeat_risk') && (
        <p className="text-[13px] text-red-700">{pupil.flags.find((f) => f.kind === 'repeat_risk')?.detail}</p>
      )}
    </li>
  )
}

export function RecommendationBoard({ overview }: { overview: Overview }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const total = overview.sections.reduce((n, s) => n + s.total, 0)
  const answered = overview.sections.reduce((n, s) => n + s.answered, 0)

  return (
    <Card>
      <CardHeader
        title="What the class teachers say"
        action={<Badge tone={answered === total && total > 0 ? 'green' : 'amber'}>{answered} of {total} answered</Badge>}
      />
      <div className="divide-y divide-ink-100 border-t border-ink-100">
        {overview.sections.map((section) => {
          const s = status(section)
          const isOpen = open.has(section.sectionId)
          return (
            <section key={section.sectionId}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(section.sectionId)}
                  className="flex min-h-[52px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50"
                >
                  <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-500 transition-transform', !isOpen && '-rotate-90')} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink-950">{section.name}</span>
                    <span className="block truncate text-xs font-normal text-ink-500">{section.formTeacher ?? 'Nobody is form teacher yet'}</span>
                  </span>
                  {section.repeat > 0 && <Badge tone="amber">{section.repeat} repeat</Badge>}
                  <span className="hidden text-xs tabular-nums text-ink-500 sm:inline">{section.answered}/{section.total}</span>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </button>
              </h3>
              {isOpen && (
                <ul className="divide-y divide-ink-100 border-t border-ink-100 px-5">
                  {section.pupils.map((p) => (
                    <PupilLine key={p.studentId} pupil={p} final={section.isFinal} />
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </Card>
  )
}
