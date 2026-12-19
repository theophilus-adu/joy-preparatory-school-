'use client'

import { StatCard } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { BarsChart } from './charts-lazy'
import { num, Panel, TableWrap } from './shared'

interface Staffing {
  by_role: { role: string; male: number; female: number; unspecified: number; total: number }[]
  total_staff: number
  active_pupils: number
  pupil_teacher_ratio: number | null
}

const ROLE_NAMES: Record<string, string> = {
  director: 'Proprietor',
  headmaster: 'Headteacher',
  teacher: 'Teachers',
  accountant: 'Accountants',
}

export function StaffingTab() {
  const { data, loading, error, reload } = useApi<Staffing>('/analytics/ges/staffing')
  return (
    <div className="space-y-5">
      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Staff" value={num(data.total_staff)} />
          <StatCard label="Active pupils" value={num(data.active_pupils)} tone="green" />
          <StatCard label="Pupils per teacher" value={data.pupil_teacher_ratio ?? '—'} tone="amber" />
        </div>
      )}
      <Panel title="Staff by role" loading={loading} error={error} onRetry={reload} empty={data && data.by_role.length === 0 ? 'No staff records yet' : false}>
        {data && (
          <>
            <BarsChart
              label="Male and female staff in each role"
              height={220}
              data={data.by_role.map((r) => ({
                name: ROLE_NAMES[r.role] ?? r.role,
                male: r.male,
                female: r.female,
                unspecified: r.unspecified,
              }))}
              xKey="name"
              stacked
              series={[
                { key: 'male', label: 'Male' },
                { key: 'female', label: 'Female' },
                { key: 'unspecified', label: 'Not stated' },
              ]}
            />
            <TableWrap label="Staff by role">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Role</th>
                  <th className="th text-right">Male</th>
                  <th className="th text-right">Female</th>
                  <th className="th text-right">Not stated</th>
                  <th className="th text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {data.by_role.map((r) => (
                  <tr key={r.role}>
                    <td className="td font-medium text-ink-950">{ROLE_NAMES[r.role] ?? r.role}</td>
                    <td className="td text-right tabular-nums">{r.male}</td>
                    <td className="td text-right tabular-nums">{r.female}</td>
                    <td className="td text-right tabular-nums">{r.unspecified}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </>
        )}
      </Panel>
    </div>
  )
}
