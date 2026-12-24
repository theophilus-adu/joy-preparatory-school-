'use client'

import { ChevronDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader } from '@/components/ui'
import { cn } from '@/lib/utils'
import type { Decision } from './types'

export interface Detail {
  student_id: number
  index_number: string
  name: string
  from: string
  to: string | null
  outcome: 'promoted' | 'graduated' | 'repeated'
  recommendation: Decision | null
}

export interface Summary {
  dry_run: boolean
  promoted: number
  graduated: number
  repeated: number
  skipped_already_done: number
  undecided: number
  created_sections: string[]
  details: Detail[]
}

export interface PupilNote {
  note: string | null
  risk: string | null
  average: number | null
  final: boolean
}

export function PromotionPreview({
  summary,
  repeat,
  info,
  onToggle,
  counts,
  onRun,
  busy,
}: {
  summary: Summary
  repeat: Set<number>
  info: Map<number, PupilNote>
  onToggle: (id: number) => void
  counts: { total: number; graduating: number; repeating: number; promoting: number; undecided: number }
  onRun: () => void
  busy: boolean
}) {
  const groups = useMemo(() => {
    const map = new Map<string, Detail[]>()
    for (const d of summary.details) {
      const list = map.get(d.from) ?? []
      list.push(d)
      map.set(d.from, list)
    }
    return [...map.entries()]
  }, [summary.details])

  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const isOpen = (from: string) => groups.length === 1 || expanded.has(from)
  const toggleGroup = (from: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(from)) next.delete(from)
      else next.add(from)
      return next
    })

  return (
    <Card>
      <CardHeader
        title="Review"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">{counts.promoting} move up</Badge>
            <Badge tone="blue">{counts.graduating} graduate</Badge>
            <Badge tone="amber">{counts.repeating} repeat</Badge>
            {counts.undecided > 0 && <Badge tone="red">{counts.undecided} not answered</Badge>}
            <Button write onClick={onRun} disabled={busy}>Promote {counts.total} pupils</Button>
          </div>
        }
      />
      <div className="divide-y divide-ink-100 border-t border-ink-100">
        {groups.map(([from, rows]) => {
          const open = isOpen(from)
          const repeating = rows.filter((r) => repeat.has(r.student_id)).length
          const waiting = rows.filter((r) => r.recommendation === null && !repeat.has(r.student_id)).length
          const target = rows.find((r) => r.to && r.to !== r.from)?.to
          return (
            <section key={from}>
              <h3>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => groups.length > 1 && toggleGroup(from)}
                  className={cn(
                    'flex min-h-[48px] w-full items-center gap-3 px-5 py-2.5 text-left text-sm focus:outline-none focus-visible:bg-ink-50',
                    groups.length > 1 && 'hover:bg-ink-50',
                  )}
                >
                  {groups.length > 1 && (
                    <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-500 transition-transform', !open && '-rotate-90')} />
                  )}
                  <span className="font-semibold text-ink-950">{from}</span>
                  <span className="text-xs font-normal text-ink-500">{target ? `to ${target}` : info.get(rows[0].student_id)?.final ? 'Graduating' : ''}</span>
                  <span className="ml-auto text-xs tabular-nums text-ink-500">
                    {rows.length} pupils{repeating > 0 ? ` · ${repeating} repeating` : ''}{waiting > 0 ? ` · ${waiting} not answered` : ''}
                  </span>
                </button>
              </h3>
              {open && (
                <ul className="divide-y divide-ink-100 border-t border-ink-100 px-5">
                  {rows.map((d) => {
                    const id = `repeat-${d.student_id}`
                    const extra = info.get(d.student_id)
                    const holding = repeat.has(d.student_id)
                    return (
                      <li key={d.student_id} className="space-y-1 py-2 text-sm">
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate text-ink-950">{d.name}</span>
                            <span className="text-xs text-ink-500">
                              <span className="font-mono">{d.index_number}</span>
                              {extra?.average != null ? ` · Average ${extra.average.toFixed(1)}` : ''}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-3">
                            {d.recommendation === 'promote' && <Badge tone="green">Teacher: {extra?.final ? 'graduate' : 'move up'}</Badge>}
                            {d.recommendation === 'repeat' && <Badge tone="amber">Teacher: repeat</Badge>}
                            {d.recommendation === null && <Badge>No answer</Badge>}
                            {!holding && extra?.final && <Badge tone="blue">Graduates</Badge>}
                            <label htmlFor={id} className="flex min-h-[44px] cursor-pointer items-center gap-2 text-ink-700">
                              <input
                                id={id}
                                type="checkbox"
                                className="h-4 w-4 rounded border-ink-300 text-gold-500 focus:ring-gold-400"
                                checked={holding}
                                onChange={() => onToggle(d.student_id)}
                              />
                              Repeat
                            </label>
                          </span>
                        </div>
                        {extra?.note && <p className="text-[13px] text-ink-700">“{extra.note}”</p>}
                        {extra?.risk && d.recommendation !== 'repeat' && !holding && <p className="text-[13px] text-red-700">{extra.risk}</p>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </Card>
  )
}
