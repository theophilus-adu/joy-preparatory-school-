'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { downloadCSV } from '@/lib/utils'
import { Panel, TableWrap } from '@/components/reports/shared'
import type { AttendanceRow, TeachingRow } from './types'

export function AttendanceView({ termId, termLabel }: { termId: number; termLabel: string }) {
  const { data, loading, error, reload } = useApi<{ rows: AttendanceRow[] }>('/api/archive/attendance', { termId })
  const rows = data?.rows ?? []
  const exportRows = () =>
    downloadCSV(`attendance-${termLabel.replace(/\W+/g, '-')}.csv`, [
      ['Class', 'Present', 'Late', 'Absent', 'Excused', 'Marks', 'Attendance %'],
      ...rows.map((r) => [r.className, r.present, r.late, r.absent, r.excused, r.marks, r.rate ?? '']),
    ])
  return (
    <Panel
      title="Attendance"
      loading={loading}
      error={error}
      onRetry={reload}
      empty={!loading && !rows.length ? 'No attendance was recorded in this term.' : false}
      action={<Button variant="secondary" disabled={!rows.length} onClick={exportRows}><Download className="h-4 w-4" /> Download</Button>}
    >
      <TableWrap label="Attendance by class">
        <thead>
          <tr className="border-y border-ink-200">
            <th className="th">Class</th>
            <th className="th text-right">Present</th>
            <th className="th text-right">Late</th>
            <th className="th text-right">Absent</th>
            <th className="th text-right">Excused</th>
            <th className="th text-right">Attendance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {rows.map((r) => (
            <tr key={r.className}>
              <td className="td font-medium text-ink-950">{r.className}</td>
              <td className="td text-right tabular-nums">{r.present}</td>
              <td className="td text-right tabular-nums">{r.late}</td>
              <td className="td text-right tabular-nums">{r.absent}</td>
              <td className="td text-right tabular-nums">{r.excused}</td>
              <td className="td text-right tabular-nums">{r.rate === null ? '–' : `${r.rate}%`}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </Panel>
  )
}

export function TeachingView({ yearId, yearName }: { yearId: number; yearName: string }) {
  const [search, setSearch] = useState('')
  const { data, loading, error, reload } = useApi<{ rows: TeachingRow[] }>('/api/archive/staff', { yearId })
  const q = search.trim().toLowerCase()
  const rows = (data?.rows ?? []).filter((r) => !q || `${r.teacher} ${r.className} ${r.subject}`.toLowerCase().includes(q))
  const exportRows = () =>
    downloadCSV(`teaching-${yearName.replace(/\W+/g, '-')}.csv`, [['Teacher', 'Class', 'Subject'], ...rows.map((r) => [r.teacher, r.className, r.subject])])
  return (
    <Panel
      title="Who taught what"
      loading={loading}
      error={error}
      onRetry={reload}
      empty={!loading && !(data?.rows.length ?? 0) ? 'No teaching allocations were recorded for this year.' : false}
      action={<Button variant="secondary" disabled={!rows.length} onClick={exportRows}><Download className="h-4 w-4" /> Download</Button>}
    >
      <div className="px-5 pb-4">
        <label className="block max-w-xs">
          <span className="label">Search</span>
          <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Teacher, class or subject" />
        </label>
      </div>
      <TableWrap label="Teaching allocations">
        <thead>
          <tr className="border-y border-ink-200">
            <th className="th">Teacher</th>
            <th className="th">Class</th>
            <th className="th">Subject</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {rows.map((r, i) => (
            <tr key={`${r.teacher}${r.className}${r.subject}${i}`}>
              <td className="td font-medium text-ink-950">{r.teacher}</td>
              <td className="td">{r.className}</td>
              <td className="td">{r.subject}</td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
    </Panel>
  )
}
