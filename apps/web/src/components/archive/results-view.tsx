'use client'

import { ChevronDown, ChevronRight, Download } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { Badge, Button } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { downloadCSV } from '@/lib/utils'
import { Filters, Panel, SelectField, TableWrap } from '@/components/reports/shared'
import type { ResultRow } from './types'

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export function ResultsView({ termId, termLabel, classes }: { termId: number; termLabel: string; classes: { id: string; name: string }[] }) {
  const [classId, setClassId] = useState('')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const { data, loading, error, reload } = useApi<{ rows: ResultRow[] }>('/api/archive/results', { termId, classId })
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.rows ?? []).filter((r) => !q || `${r.name} ${r.indexNumber}`.toLowerCase().includes(q))
  }, [data, search])

  const exportRows = () => {
    const out: (string | number)[][] = [['Pupil', 'Index number', 'Class', 'Term average', 'Position', 'Class size', 'Subject', 'Class score', 'Exam score', 'Total', 'Grade', 'Subject position']]
    for (const r of rows) {
      if (!r.subjects.length) out.push([r.name, r.indexNumber, r.className, r.average, r.position, r.classSize, '', '', '', '', '', ''])
      for (const s of r.subjects) out.push([r.name, r.indexNumber, r.className, r.average, r.position, r.classSize, s.subject, s.classScore ?? '', s.examScore ?? '', s.total, s.grade ?? '', s.position])
    }
    downloadCSV(`results-${termLabel.replace(/\W+/g, '-')}.csv`, out)
  }

  return (
    <Panel
      title="Results"
      loading={loading}
      error={error}
      onRetry={reload}
      action={<Button variant="secondary" disabled={!rows.length} onClick={exportRows}><Download className="h-4 w-4" /> Download</Button>}
    >
      <div className="px-5">
        <Filters>
          <SelectField label="Class" value={classId} onChange={setClassId} placeholder="All classes" options={classes.map((c) => ({ value: c.id, label: c.name }))} />
          <label className="block min-w-[14rem]">
            <span className="label">Find a pupil</span>
            <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or index number" />
          </label>
        </Filters>
      </div>
      {!rows.length ? (
        <p className="px-5 pb-6 text-sm text-ink-500">No results were recorded for this selection.</p>
      ) : (
        <TableWrap label="Results">
          <thead>
            <tr className="border-y border-ink-200">
              <th className="th w-8" />
              <th className="th">Pupil</th>
              <th className="th">Class</th>
              <th className="th text-right">Average</th>
              <th className="th text-right">Position</th>
              <th className="th text-right">Attendance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.map((r) => (
              <Fragment key={r.studentId}>
                <tr className="cursor-pointer hover:bg-ink-50" onClick={() => setOpen(open === r.studentId ? null : r.studentId)}>
                  <td className="td">{open === r.studentId ? <ChevronDown className="h-4 w-4 text-ink-400" /> : <ChevronRight className="h-4 w-4 text-ink-400" />}</td>
                  <td className="td">
                    <p className="font-medium text-ink-950">{r.name}</p>
                    <p className="text-xs text-ink-500">{r.indexNumber}</p>
                  </td>
                  <td className="td">{r.className}</td>
                  <td className="td text-right tabular-nums">{r.average.toFixed(1)}</td>
                  <td className="td text-right tabular-nums">
                    {ordinal(r.position)} <span className="text-ink-400">of {r.classSize}</span>
                  </td>
                  <td className="td text-right tabular-nums text-ink-600">{r.daysTotal ? `${r.daysPresent}/${r.daysTotal}` : '–'}</td>
                </tr>
                {open === r.studentId && (
                  <tr className="bg-ink-50/60">
                    <td />
                    <td colSpan={5} className="px-3 pb-4 pt-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-ink-600">
                        <Badge tone={r.approved ? 'green' : 'amber'} dot>{r.approved ? 'Report approved' : 'Not approved'}</Badge>
                        {r.remark && <span><span className="font-semibold">Class teacher:</span> {r.remark}</span>}
                        {r.headRemark && <span><span className="font-semibold">Headteacher:</span> {r.headRemark}</span>}
                      </div>
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="text-xs text-ink-500">
                            <th className="py-1 pr-3 font-medium">Subject</th>
                            <th className="py-1 pr-3 text-right font-medium">Class</th>
                            <th className="py-1 pr-3 text-right font-medium">Exam</th>
                            <th className="py-1 pr-3 text-right font-medium">Total</th>
                            <th className="py-1 pr-3 text-right font-medium">Grade</th>
                            <th className="py-1 text-right font-medium">Position</th>
                          </tr>
                        </thead>
                        <tbody>
                          {r.subjects.map((s) => (
                            <tr key={s.subject} className="border-t border-ink-100">
                              <td className="py-1.5 pr-3">{s.subject}</td>
                              <td className="py-1.5 pr-3 text-right tabular-nums">{s.classScore ?? '–'}</td>
                              <td className="py-1.5 pr-3 text-right tabular-nums">{s.examScore ?? '–'}</td>
                              <td className="py-1.5 pr-3 text-right tabular-nums font-medium">{s.total}</td>
                              <td className="py-1.5 pr-3 text-right">{s.grade ?? '–'}</td>
                              <td className="py-1.5 text-right tabular-nums">{ordinal(s.position)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Panel>
  )
}
