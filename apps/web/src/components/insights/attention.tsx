'use client'

import { Badge, Card, CardHeader, EmptyState } from '@/components/ui'
import { CheckCircle2 } from 'lucide-react'
import { FLAG_LABEL, FLAG_TONE, type ClassInsights } from './types'

export function Attention({ data }: { data: ClassInsights }) {
  const grouped = new Map<string, { name: string; flags: ClassInsights['attention'] }>()
  for (const a of data.attention) {
    const entry = grouped.get(a.studentId) ?? { name: a.name, flags: [] }
    entry.flags.push(a)
    grouped.set(a.studentId, entry)
  }
  const rows = [...grouped.entries()]
  return (
    <Card>
      <CardHeader title="Needs attention" />
      {rows.length === 0 ? (
        <EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="No one is flagged" description="Marks must be entered before pupils can be checked." />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {rows.map(([id, row]) => (
            <li key={id} className="px-5 py-3.5">
              <p className="font-medium text-ink-950">{row.name}</p>
              <ul className="mt-2 space-y-1.5">
                {row.flags.map((f) => (
                  <li key={f.kind} className="flex items-start gap-2 text-sm text-ink-700">
                    <Badge tone={FLAG_TONE[f.kind]} className="shrink-0">{FLAG_LABEL[f.kind]}</Badge>
                    <span className="min-w-0 pt-0.5">{f.detail}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
