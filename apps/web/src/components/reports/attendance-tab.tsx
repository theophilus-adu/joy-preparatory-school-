'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { Badge, StatCard } from '@/components/ui'
import { formatDate } from '@/lib/utils'
import { useApi } from '@/lib/use-api'
import { BarsChart, TrendChart } from './charts-lazy'
import { DateField, daysAgo, Filters, isoDay, num, Panel, SelectField, TableWrap, useSections } from './shared'

interface Trend {
  series: { date: string; recorded: number; present: number; late: number; absent: number; excused: number; attendance_rate: number | null }[]
}

interface ByClass {
  threshold: number
  sections: {
    section_id: number
    section: string
    students: number
    school_days: number
    average_attendance: number | null
    meets_threshold: boolean
    students_below_threshold: number
    below_threshold: { student_id: number; index_number: string; name: string; attendance_percentage: number }[]
  }[]
}

function ThresholdKey({ value }: { value: number | null }) {
  if (value === null) return null
  return (
    <span className="flex items-center gap-2 text-xs text-ink-500">
      <span className="w-5 border-t-2 border-dashed border-amber-500" aria-hidden="true" />
      GES {value}%
    </span>
  )
}

export function AttendanceTab() {
  const [start, setStart] = useState(daysAgo(30))
  const [end, setEnd] = useState(isoDay(new Date()))
  const [sectionId, setSectionId] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const { sections } = useSections()
  const valid = start !== '' && end !== '' && end >= start
  const params = { start, end, section_id: sectionId }
  const trend = useApi<Trend>(valid ? '/analytics/attendance/trend' : null, params)
  const byClass = useApi<ByClass>(valid ? '/analytics/ges/attendance' : null, params)

  const average = useMemo(() => {
    const rows = (byClass.data?.sections ?? []).filter((s) => s.average_attendance !== null)
    if (!rows.length) return null
    return Math.round((rows.reduce((sum, s) => sum + num(s.average_attendance), 0) / rows.length) * 10) / 10
  }, [byClass.data])

  const threshold = byClass.data ? num(byClass.data.threshold) : null
  const floor = useMemo(() => {
    const rates = (trend.data?.series ?? []).map((d) => d.attendance_rate).filter((r): r is number => r !== null)
    if (!rates.length) return 0
    return Math.max(0, Math.floor((Math.min(...rates, threshold ?? 100) - 5) / 5) * 5)
  }, [trend.data, threshold])

  return (
    <div className="space-y-5">
      <Filters>
        <DateField label="From" value={start} onChange={setStart} />
        <DateField label="To" value={end} onChange={setEnd} />
        <SelectField
          label="Class"
          value={sectionId}
          onChange={setSectionId}
          placeholder="All classes"
          options={sections.map((s) => ({ value: String(s.id), label: s.full_name }))}
        />
      </Filters>
      {!valid && <p role="alert" className="text-sm text-red-700">Choose an end date on or after the start date.</p>}
      {byClass.data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Average attendance" value={average === null ? '—' : `${average}%`} />
          <StatCard label="GES threshold" value={`${num(byClass.data.threshold)}%`} tone="amber" />
          <StatCard
            label="Classes below threshold"
            value={byClass.data.sections.filter((s) => s.average_attendance !== null && !s.meets_threshold).length}
            tone="red"
          />
          <StatCard label="Pupils below threshold" value={byClass.data.sections.reduce((n, s) => n + s.students_below_threshold, 0)} tone="red" />
        </div>
      )}
      <Panel
        title="Daily attendance rate"
        action={<ThresholdKey value={threshold} />}
        loading={trend.loading}
        error={trend.error}
        onRetry={trend.reload}
        empty={trend.data && trend.data.series.length === 0 ? 'No registers in this period' : false}
      >
        {trend.data && (
          <TrendChart
            label="Percentage of pupils attending each day"
            data={trend.data.series.map((d) => ({ date: formatDate(d.date).replace(/ \d{4}$/, ''), rate: d.attendance_rate }))}
            xKey="date"
            series={[{ key: 'rate', label: 'Attendance' }]}
            domain={[floor, 100]}
            reference={threshold === null ? undefined : { value: threshold, label: `GES ${threshold}%` }}
            axisFormat={(v) => `${v}%`}
            format={(v) => `${v}%`}
          />
        )}
      </Panel>
      <Panel
        title="By class"
        action={<ThresholdKey value={threshold} />}
        loading={byClass.loading}
        error={byClass.error}
        onRetry={byClass.reload}
        empty={byClass.data && byClass.data.sections.length === 0 ? 'No classes set up' : false}
      >
        {byClass.data && (
          <>
            <BarsChart
              label="Average attendance percentage by class"
              height={240}
              data={byClass.data.sections.map((s) => ({ name: s.section, rate: s.average_attendance }))}
              xKey="name"
              series={[{ key: 'rate', label: 'Average %' }]}
              format={(v) => `${v}%`}
              axisFormat={(v) => `${v}%`}
              reference={threshold === null ? undefined : { value: threshold, label: `GES ${threshold}%` }}
            />
            <TableWrap label="Attendance by class">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th w-8" />
                  <th className="th">Class</th>
                  <th className="th text-right">Pupils</th>
                  <th className="th text-right">Days</th>
                  <th className="th text-right">Average</th>
                  <th className="th">GES</th>
                  <th className="th text-right">Below</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {byClass.data.sections.map((s) => {
                  const expanded = open === s.section_id
                  return (
                    <Fragment key={s.section_id}>
                      <tr>
                        <td className="td">
                          {s.students_below_threshold > 0 && (
                            <button
                              aria-expanded={expanded}
                              aria-label={`${expanded ? 'Hide' : 'Show'} pupils below threshold in ${s.section}`}
                              onClick={() => setOpen(expanded ? null : s.section_id)}
                              className="rounded p-1 text-ink-500 hover:bg-ink-100 hover:text-ink-950"
                            >
                              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </button>
                          )}
                        </td>
                        <td className="td font-medium text-ink-950">{s.section}</td>
                        <td className="td text-right tabular-nums">{s.students}</td>
                        <td className="td text-right tabular-nums">{s.school_days}</td>
                        <td className="td text-right font-semibold tabular-nums text-ink-950">
                          {s.average_attendance === null ? '—' : `${s.average_attendance}%`}
                        </td>
                        <td className="td">
                          {s.average_attendance === null ? (
                            <Badge>No data</Badge>
                          ) : s.meets_threshold ? (
                            <Badge tone="green">Meets</Badge>
                          ) : (
                            <Badge tone="red">Below</Badge>
                          )}
                        </td>
                        <td className="td text-right tabular-nums">{s.students_below_threshold}</td>
                      </tr>
                      {expanded && (
                        <tr>
                          <td />
                          <td colSpan={6} className="bg-ink-50 px-4 py-3">
                            <ul className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                              {s.below_threshold.map((p) => (
                                <li key={p.student_id} className="flex justify-between gap-3">
                                  <span className="truncate text-ink-800">{p.name}</span>
                                  <span className="font-semibold tabular-nums text-red-700">{p.attendance_percentage}%</span>
                                </li>
                              ))}
                            </ul>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </TableWrap>
          </>
        )}
      </Panel>
    </div>
  )
}
