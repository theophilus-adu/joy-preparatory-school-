'use client'

import { ArrowDown, ArrowUp } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui'
import { cn } from '@/lib/utils'
import { ordinal, type ClassInsights } from './types'

export function Pupils({ data }: { data: ClassInsights }) {
  const subjects = data.subjects
  return (
    <Card>
      <CardHeader title="Pupils" />
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-ink-100">
          <thead className="bg-ink-50">
            <tr>
              {data.fullAccess && <th className="th">Position</th>}
              <th className="th">Pupil</th>
              {data.fullAccess && <th className="th text-right">Average</th>}
              {data.fullAccess && <th className="th text-right">Change</th>}
              {subjects.map((s) => (
                <th key={s.subjectId} className="th min-w-[5.5rem] max-w-[7rem] !whitespace-normal text-right leading-tight" title={s.subject}>{s.subject}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {[...data.pupils]
              .sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || a.name.localeCompare(b.name))
              .map((p) => (
                <tr key={p.studentId}>
                  {data.fullAccess && (
                    <td className="td font-semibold text-ink-950">{p.position ? `${ordinal(p.position)}` : '—'}</td>
                  )}
                  <td className="td">
                    <span className="block font-medium text-ink-950">{p.name}</span>
                    <span className="block text-xs text-ink-500">{p.indexNumber}</span>
                  </td>
                  {data.fullAccess && <td className="td text-right tabular-nums">{p.average?.toFixed(1) ?? '—'}</td>}
                  {data.fullAccess && (
                    <td className="td text-right tabular-nums">
                      {p.trend === null ? (
                        '—'
                      ) : (
                        <span className={cn('inline-flex items-center gap-1', p.trend > 0 && 'text-emerald-700', p.trend < 0 && 'text-red-600')}>
                          {p.trend > 0 ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : p.trend < 0 ? <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                          {Math.abs(p.trend).toFixed(1)}
                          <span className="sr-only">{p.trend > 0 ? ' up' : p.trend < 0 ? ' down' : ''}</span>
                        </span>
                      )}
                    </td>
                  )}
                  {subjects.map((s) => {
                    const cell = p.subjects.find((x) => x.subjectId === s.subjectId)
                    return (
                      <td key={s.subjectId} className="td text-right">
                        {cell ? (
                          <>
                            <span className={cn('block font-semibold tabular-nums', cell.total < 50 ? 'text-red-600' : 'text-ink-950')}>{cell.total}</span>
                            <span className="block text-xs text-ink-500">{ordinal(cell.position)}</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
