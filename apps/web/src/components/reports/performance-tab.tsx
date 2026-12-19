'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { BarsChart } from './charts-lazy'
import { Filters, num, Panel, SelectField, TableWrap, TermSelect, useSections, useTerms } from './shared'

interface TopStudent {
  student_id: number
  index_number: string
  name: string
  section: string | null
  average_score: number
  position_in_class: number | null
}

interface SubjectRow {
  subject: string
  average: number
  students: number
  below_50_percent: number
}

interface ClassRow {
  section_id: number
  section: string
  average: number
  students: number
}

export function PerformanceTab() {
  const { terms, currentTermId } = useTerms()
  const { classes } = useSections()
  const [termChoice, setTermChoice] = useState<number>()
  const [classId, setClassId] = useState('')
  const termId = termChoice ?? currentTermId
  const params = { term_id: termId, class_id: classId }
  const top = useApi<TopStudent[]>(termId ? '/analytics/performance/top-students' : null, { ...params, limit: 10 })
  const subjects = useApi<{ weakest_first: SubjectRow[]; weak_subjects: SubjectRow[] }>(termId ? '/analytics/performance/subjects' : null, params)
  const sections = useApi<ClassRow[]>(termId ? '/analytics/performance/class-averages' : null, { term_id: termId })

  return (
    <div className="space-y-5">
      <Filters>
        <TermSelect terms={terms} value={termId} onChange={setTermChoice} />
        <SelectField
          label="Class"
          value={classId}
          onChange={setClassId}
          placeholder="All classes"
          options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
        />
      </Filters>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel
          title="Class averages"
          loading={sections.loading}
          error={sections.error}
          onRetry={sections.reload}
          empty={sections.data && sections.data.length === 0 ? 'No results computed for this term' : false}
        >
          {sections.data && (
            <>
              <BarsChart
                label="Average score for each class"
                horizontal
                height={Math.max(220, sections.data.length * 30)}
                data={sections.data.map((s) => ({ name: s.section, average: s.average }))}
                xKey="name"
                series={[{ key: 'average', label: 'Average' }]}
                axisFormat={(v) => `${v}`}
              />
              <TableWrap label="Class averages">
                <thead>
                  <tr className="border-y border-ink-200">
                    <th className="th">Class</th>
                    <th className="th text-right">Pupils</th>
                    <th className="th text-right">Average</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {sections.data.map((s) => (
                    <tr key={s.section_id}>
                      <td className="td font-medium text-ink-950">{s.section}</td>
                      <td className="td text-right tabular-nums">{s.students}</td>
                      <td className="td text-right font-semibold tabular-nums text-ink-950">{num(s.average)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </>
          )}
        </Panel>

        <Panel
          title="Subject averages"
          loading={subjects.loading}
          error={subjects.error}
          onRetry={subjects.reload}
          empty={subjects.data && subjects.data.weakest_first.length === 0 ? 'No results computed for this term' : false}
        >
          {subjects.data && (
            <>
              <div className="flex flex-wrap items-center gap-2 px-5 pb-3 text-sm">
                <span className="text-ink-500">Weakest</span>
                {subjects.data.weak_subjects.map((s) => (
                  <Badge key={s.subject} tone="red">
                    {s.subject} · {s.average}
                  </Badge>
                ))}
              </div>
              <BarsChart
                label="Average score for each subject, weakest first"
                horizontal
                height={Math.max(220, subjects.data.weakest_first.length * 30)}
                data={subjects.data.weakest_first.map((s) => ({ name: s.subject, average: s.average }))}
                xKey="name"
                series={[{ key: 'average', label: 'Average' }]}
              />
              <TableWrap label="Subject averages">
                <thead>
                  <tr className="border-y border-ink-200">
                    <th className="th">Subject</th>
                    <th className="th text-right">Average</th>
                    <th className="th text-right">Below 50</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {subjects.data.weakest_first.map((s) => (
                    <tr key={s.subject}>
                      <td className="td font-medium text-ink-950">{s.subject}</td>
                      <td className="td text-right font-semibold tabular-nums text-ink-950">{s.average}</td>
                      <td className="td text-right tabular-nums">
                        {s.below_50_percent} of {s.students}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </>
          )}
        </Panel>
      </div>

      <Panel
        title="Top pupils"
        loading={top.loading}
        error={top.error}
        onRetry={top.reload}
        empty={top.data && top.data.length === 0 ? 'No results computed for this term' : false}
      >
        {top.data && (
          <TableWrap label="Top pupils">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th hidden w-12 sm:table-cell">#</th>
                <th className="th">Pupil</th>
                <th className="th">Class</th>
                <th className="th text-right">Average</th>
                <th className="th hidden text-right sm:table-cell">Class rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {top.data.map((s, i) => (
                <tr key={s.student_id}>
                  <td className="td hidden tabular-nums sm:table-cell">{i + 1}</td>
                  <td className="td font-medium text-ink-950">{s.name}</td>
                  <td className="td">{s.section ?? '—'}</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{num(s.average_score)}</td>
                  <td className="td hidden text-right tabular-nums sm:table-cell">{s.position_in_class ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>
    </div>
  )
}
