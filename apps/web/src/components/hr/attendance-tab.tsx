'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui'
import { Card, CardHeader, EmptyState, ErrorNote, Loading } from '@/components/ui'
import { formatDate } from '@/lib/utils'
import { useApi } from '@/lib/use-api'
import { clock, daysAgo, today, type StaffRow } from './shared'

interface Row {
  staff_id: number
  name: string
  date: string
  clock_in: string | null
  clock_out: string | null
  is_late: boolean
}

export function StaffAttendanceTab() {
  const [start, setStart] = useState(daysAgo(7))
  const [end, setEnd] = useState(today())
  const [staffId, setStaffId] = useState('')
  const valid = start !== '' && end !== '' && end >= start
  const staff = useApi<StaffRow[]>('/hr/staff')
  const { data, loading, error, reload } = useApi<Row[]>(valid ? '/hr/attendance' : null, { start, end, staff_id: staffId })
  const rows = data ?? []
  const late = rows.filter((r) => r.is_late).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="label">From</span>
          <input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">To</span>
          <input type="date" className="input" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <label className="block min-w-[12rem]">
          <span className="label">Staff member</span>
          <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Everyone</option>
            {(staff.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!valid && <p role="alert" className="text-sm text-red-700">Choose an end date on or after the start date.</p>}
      <Card>
        <CardHeader title="Staff clock-ins" action={data ? <Badge tone={late ? 'amber' : 'green'}>{late} late</Badge> : undefined} />
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={error} onRetry={reload} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No clock-ins in this period" />
        ) : (
          <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="Staff clock-ins" tabIndex={0}>
            <table className="w-full text-left">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Date</th>
                  <th className="th">Staff</th>
                  <th className="th">In</th>
                  <th className="th">Out</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((r) => (
                  <tr key={`${r.staff_id}-${r.date}`}>
                    <td className="td">{formatDate(r.date)}</td>
                    <td className="td font-medium text-ink-950">{r.name}</td>
                    <td className="td tabular-nums">{clock(r.clock_in)}</td>
                    <td className="td tabular-nums">{clock(r.clock_out)}</td>
                    <td className="td">{r.is_late ? <Badge tone="amber">Late</Badge> : <Badge tone="green">On time</Badge>}</td>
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
