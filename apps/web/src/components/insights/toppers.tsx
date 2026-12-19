'use client'

import { Card, CardHeader } from '@/components/ui'
import { ordinal, type ClassInsights } from './types'

export function Toppers({ data }: { data: ClassInsights }) {
  return (
    <div className="space-y-5">
      {data.fullAccess && data.toppers.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {data.toppers.map((t) => (
            <div key={t.studentId} className="rounded-lg border border-ink-200 bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{ordinal(t.position)} overall</p>
              <p className="mt-1 truncate text-[15px] font-semibold text-ink-950" title={t.name}>{t.name}</p>
              <p className="mt-0.5 text-sm tabular-nums text-ink-600">Average {t.average.toFixed(1)}</p>
            </div>
          ))}
        </div>
      )}
      <Card>
        <CardHeader title="Top in each subject" />
        {data.subjects.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-ink-500">No marks have been entered for this class and term.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead className="bg-ink-50">
                <tr>
                  <th className="th">Subject</th>
                  <th className="th">Top pupil</th>
                  <th className="th text-right">Score</th>
                  <th className="th text-right">Class average</th>
                  <th className="th text-right">Lowest</th>
                  <th className="th text-right">Passed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.subjects.map((s) => (
                  <tr key={s.subjectId}>
                    <td className="td font-medium text-ink-950">{s.subject}</td>
                    <td className="td" title={s.top.map((t) => t.name).join(', ')}>
                      <span className="inline-block max-w-[16rem] truncate align-bottom">{s.top.map((t) => t.name).join(', ')}</span>
                    </td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{s.highest}</td>
                    <td className="td text-right tabular-nums">{s.average.toFixed(1)}</td>
                    <td className="td text-right tabular-nums">{s.lowest}</td>
                    <td className="td text-right tabular-nums">{s.passRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
