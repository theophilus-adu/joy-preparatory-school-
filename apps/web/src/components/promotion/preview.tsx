'use client'

import { useMemo } from 'react'
import { Badge, Button, Card, CardHeader } from '@/components/ui'

export interface Detail {
  student_id: number
  index_number: string
  name: string
  from: string
  to: string | null
  outcome: 'promoted' | 'graduated' | 'repeated'
}

export interface Summary {
  dry_run: boolean
  promoted: number
  graduated: number
  repeated: number
  skipped_already_done: number
  created_sections: string[]
  details: Detail[]
}

export function PromotionPreview({
  summary,
  repeat,
  onToggle,
  counts,
  onRun,
  busy,
}: {
  summary: Summary
  repeat: Set<number>
  onToggle: (id: number) => void
  counts: { total: number; graduating: number; repeating: number; promoting: number }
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

  return (
    <Card>
      <CardHeader
        title="Preview"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">{counts.promoting} promote</Badge>
            <Badge tone="blue">{counts.graduating} graduate</Badge>
            <Badge tone="amber">{counts.repeating} repeat</Badge>
            <Button onClick={onRun} disabled={busy}>Promote {counts.total} pupils</Button>
          </div>
        }
      />
      <div className="space-y-5 px-5 pb-5">
        {groups.map(([from, rows]) => (
          <section key={from}>
            <h3 className="mb-1 flex items-center justify-between border-b border-ink-200 pb-1.5 text-sm font-semibold text-ink-950">
              <span>{from}</span>
              <span className="text-xs font-normal text-ink-500">{rows[0].to ? `to ${rows[0].to}` : 'Graduating'}</span>
            </h3>
            <ul className="divide-y divide-ink-100">
              {rows.map((d) => {
                const graduating = d.outcome === 'graduated'
                const id = `repeat-${d.student_id}`
                return (
                  <li key={d.student_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate text-ink-950">{d.name}</span>
                      <span className="font-mono text-xs text-ink-500">{d.index_number}</span>
                    </span>
                    {graduating ? (
                      <Badge tone="blue">Graduates</Badge>
                    ) : (
                      <label htmlFor={id} className="flex shrink-0 cursor-pointer items-center gap-2 text-ink-700">
                        <input
                          id={id}
                          type="checkbox"
                          className="h-4 w-4 rounded border-ink-300 text-gold-500 focus:ring-gold-400"
                          checked={repeat.has(d.student_id)}
                          onChange={() => onToggle(d.student_id)}
                        />
                        Repeat
                      </label>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </Card>
  )
}
