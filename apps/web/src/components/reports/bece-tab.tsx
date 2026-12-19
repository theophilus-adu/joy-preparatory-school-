'use client'

import { useMemo, useState } from 'react'
import { Badge, StatCard } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { BarsChart, TrendChart } from './charts-lazy'
import { Filters, num, Panel, SelectField, TableWrap, useTerms } from './shared'

interface MockExam {
  exam_id: number
  exam: string
  students: {
    student_id: number
    index_number: string
    name: string
    aggregate: number | null
    position: number | null
    grades: Record<string, number>
    complete: boolean
  }[]
  subject_stats: {
    subject: string
    average_percentage: number
    credit_pass_rate: number
    grade_distribution: Record<string, number>
  }[]
  class_average_aggregate: number | null
  at_risk: number[]
}

interface Analysis {
  class: string
  mock_exams: MockExam[]
  trend: Record<string, { exam: string; aggregate: number }[]>
}

export function BeceTab() {
  const { years, currentYearId } = useTerms()
  const [yearChoice, setYearChoice] = useState<number>()
  const [examChoice, setExamChoice] = useState<number>()
  const [studentId, setStudentId] = useState('')
  const yearId = yearChoice ?? currentYearId
  const { data, loading, error, reload } = useApi<Analysis>(yearId ? '/bece/mock-analysis' : null, { academic_year_id: yearId })

  const exam = useMemo(() => {
    if (!data?.mock_exams.length) return undefined
    return data.mock_exams.find((e) => e.exam_id === examChoice) ?? data.mock_exams[data.mock_exams.length - 1]
  }, [data, examChoice])

  const nameOf = useMemo(() => {
    const map = new Map<string, string>()
    for (const e of data?.mock_exams ?? []) for (const s of e.students) map.set(String(s.student_id), s.name)
    return map
  }, [data])

  const trendPoints = studentId ? data?.trend[studentId] ?? [] : []
  const complete = exam?.students.filter((s) => s.complete) ?? []
  const sorted = exam ? [...exam.students].sort((a, b) => (a.aggregate ?? 99) - (b.aggregate ?? 99)) : []
  const subjectNames = exam ? Array.from(new Set(exam.students.flatMap((s) => Object.keys(s.grades)))).sort() : []

  return (
    <div className="space-y-5">
      <Filters>
        <SelectField
          label="Academic year"
          value={yearId ?? ''}
          onChange={(v) => {
            setYearChoice(Number(v))
            setExamChoice(undefined)
            setStudentId('')
          }}
          options={years.map((y) => ({ value: y.id, label: y.name }))}
        />
        {data && data.mock_exams.length > 0 && (
          <SelectField
            label="Mock exam"
            value={exam?.exam_id ?? ''}
            onChange={(v) => setExamChoice(Number(v))}
            options={data.mock_exams.map((e) => ({ value: e.exam_id, label: e.exam }))}
          />
        )}
      </Filters>

      <Panel
        title={data ? `${data.class} mock results` : 'BECE mock results'}
        loading={loading}
        error={error}
        onRetry={reload}
        empty={data && data.mock_exams.length === 0 ? 'No mock exams recorded for this year' : false}
      >
        {exam && (
          <div className="space-y-5 pb-4">
            <div className="grid grid-cols-2 gap-3 px-5 sm:grid-cols-4">
              <StatCard label="Class aggregate" value={exam.class_average_aggregate ?? '—'} hint="Lower is better" />
              <StatCard label="Complete results" value={`${complete.length} of ${exam.students.length}`} tone="green" />
              <StatCard label="At risk (30 or more)" value={exam.at_risk.length} tone="red" />
              <StatCard
                label="Best aggregate"
                value={complete.length ? Math.min(...complete.map((s) => num(s.aggregate))) : '—'}
                tone="amber"
              />
            </div>

            <TableWrap label="Pupil aggregates">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th sticky left-0 z-10 w-14 min-w-[3.5rem] bg-surface">Pos.</th>
                  <th className="th sticky left-14 z-10 bg-surface">Pupil</th>
                  <th className="th text-right">Aggregate</th>
                  {subjectNames.map((s) => (
                    <th key={s} className="th text-right">
                      {s}
                    </th>
                  ))}
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {sorted.map((s) => (
                  <tr key={s.student_id}>
                    <td className="td sticky left-0 z-10 w-14 min-w-[3.5rem] bg-surface tabular-nums">{s.position ?? '—'}</td>
                    <td className="td sticky left-14 z-10 bg-surface font-medium text-ink-950">{s.name}</td>
                    <td className="td text-right font-semibold tabular-nums text-ink-950">{s.aggregate ?? '—'}</td>
                    {subjectNames.map((name) => (
                      <td key={name} className="td text-right tabular-nums">
                        {s.grades[name] ?? '—'}
                      </td>
                    ))}
                    <td className="td">
                      {!s.complete ? <Badge>Incomplete</Badge> : exam.at_risk.includes(s.student_id) ? <Badge tone="red">At risk</Badge> : <Badge tone="green">On track</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
      </Panel>

      {exam && exam.subject_stats.length > 0 && (
        <Panel title="Subjects">
          <BarsChart
            label="Share of pupils with a credit pass (grade 6 or better) in each subject"
            horizontal
            height={Math.max(220, exam.subject_stats.length * 32)}
            data={exam.subject_stats.map((s) => ({ name: s.subject, rate: s.credit_pass_rate }))}
            xKey="name"
            series={[{ key: 'rate', label: 'Credit pass rate' }]}
            format={(v) => `${v}%`}
            axisFormat={(v) => `${v}%`}
          />
          <TableWrap label="Subject statistics">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th">Subject</th>
                <th className="th text-right">Average</th>
                <th className="th text-right">Credit pass</th>
                <th className="th">Grades (1 to 9)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {exam.subject_stats.map((s) => (
                <tr key={s.subject}>
                  <td className="td font-medium text-ink-950">{s.subject}</td>
                  <td className="td text-right tabular-nums">{num(s.average_percentage)}%</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{num(s.credit_pass_rate)}%</td>
                  <td className="td tabular-nums">
                    {Object.entries(s.grade_distribution)
                      .map(([grade, count]) => `${grade}×${count}`)
                      .join('  ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Panel>
      )}

      {data && data.mock_exams.length > 1 && (
        <Panel title="Pupil progress">
          <div className="px-5 pb-3">
            <SelectField
              label="Pupil"
              value={studentId}
              onChange={setStudentId}
              placeholder="Choose a pupil"
              options={Object.keys(data.trend).map((id) => ({ value: id, label: nameOf.get(id) ?? id }))}
            />
          </div>
          {trendPoints.length > 0 ? (
            <TrendChart
              label="Aggregate across mock exams, lower is better"
              data={trendPoints.map((p) => ({ exam: p.exam, aggregate: p.aggregate }))}
              xKey="exam"
              series={[{ key: 'aggregate', label: 'Aggregate' }]}
              height={220}
            />
          ) : (
            <p className="px-5 pb-5 text-sm text-ink-500">Choose a pupil to see their aggregate across the mocks.</p>
          )}
        </Panel>
      )}
    </div>
  )
}
