'use client'

import { Printer } from 'lucide-react'
import { Button, StatCard } from '@/components/ui'
import { formatDate } from '@/lib/utils'
import { useApi } from '@/lib/use-api'
import { BarsChart } from './charts-lazy'
import { isoDay, num, Panel, TableWrap } from './shared'

interface Enrolment {
  classes: { class: string; rank: number; male: number; female: number; total: number }[]
  totals: { male: number; female: number; total: number }
  by_status: Record<string, number>
}

export function EnrolmentTab({ schoolName }: { schoolName: string }) {
  const { data, loading, error, reload } = useApi<Enrolment>('/analytics/ges/enrollment')
  const ratio = data && data.totals.female ? (data.totals.male / data.totals.female).toFixed(2) : '—'

  return (
    <div className="space-y-5">
      <div className="hidden print:block">
        <h2 className="text-xl font-semibold">{schoolName}</h2>
        <p className="text-sm">Enrolment by class · {formatDate(isoDay(new Date()))}</p>
      </div>
      <div className="no-print flex justify-end">
        <Button variant="secondary" onClick={() => window.print()} disabled={!data}>
          <Printer className="h-4 w-4" /> Print
        </Button>
      </div>
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Active pupils" value={num(data.totals.total)} />
          <StatCard label="Boys" value={num(data.totals.male)} />
          <StatCard label="Girls" value={num(data.totals.female)} tone="green" />
          <StatCard label="Boys to girls" value={ratio} tone="amber" />
        </div>
      )}
      <Panel title="Pupils by class" loading={loading} error={error} onRetry={reload} empty={data && data.classes.length === 0 ? 'No pupils enrolled yet' : false}>
        {data && (
          <>
            <BarsChart
              label="Boys and girls enrolled in each class"
              data={data.classes.map((c) => ({ name: c.class, male: c.male, female: c.female }))}
              xKey="name"
              stacked
              series={[
                { key: 'male', label: 'Boys' },
                { key: 'female', label: 'Girls' },
              ]}
            />
            <TableWrap label="Enrolment by class">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Class</th>
                  <th className="th text-right">Boys</th>
                  <th className="th text-right">Girls</th>
                  <th className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.classes.map((c) => (
                  <tr key={c.class}>
                    <td className="td font-medium text-ink-950">{c.class}</td>
                    <td className="td text-right tabular-nums">{c.male}</td>
                    <td className="td text-right tabular-nums">{c.female}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{c.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink-300">
                  <td className="td font-semibold text-ink-950">All classes</td>
                  <td className="td text-right font-semibold tabular-nums">{data.totals.male}</td>
                  <td className="td text-right font-semibold tabular-nums">{data.totals.female}</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{data.totals.total}</td>
                </tr>
              </tfoot>
            </TableWrap>
          </>
        )}
      </Panel>
      {data && Object.keys(data.by_status).length > 0 && (
        <Panel title="Pupils by status">
          <ul className="flex flex-wrap gap-x-8 gap-y-2 px-5 pb-5 text-sm">
            {Object.entries(data.by_status).map(([status, count]) => (
              <li key={status} className="flex items-baseline gap-2">
                <span className="capitalize text-ink-600">{status.replace(/_/g, ' ')}</span>
                <span className="font-semibold tabular-nums text-ink-950">{count}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
