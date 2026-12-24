'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Button, Toast } from '@/components/ui'
import { downloadFile } from '@/lib/use-api'
import { DateField, daysAgo, isoDay, Panel, SelectField, useSections, useTerms } from './shared'

type Format = 'xlsx' | 'csv' | 'pdf'
type Need = 'dates' | 'term' | 'termOptional' | 'termSection'

interface Dataset {
  key: string
  title: string
  need?: Need
  roles: string[]
}

const ALL_REPORTING = ['proprietor', 'headteacher', 'accountant']
const MONEY_REPORTING = ['proprietor', 'accountant']

const DATASETS: Dataset[] = [
  { key: 'students', title: 'Pupil register', roles: ALL_REPORTING },
  { key: 'staff', title: 'Staff list', roles: ALL_REPORTING },
  { key: 'enrollment', title: 'Enrolment by class', roles: ALL_REPORTING },
  { key: 'attendance', title: 'Attendance by class', need: 'dates', roles: ['proprietor', 'headteacher'] },
  { key: 'payments', title: 'Fee payments', need: 'dates', roles: MONEY_REPORTING },
  { key: 'defaulters', title: 'Fee debtors', need: 'termOptional', roles: MONEY_REPORTING },
  { key: 'broadsheet', title: 'Class broadsheet', need: 'termSection', roles: ['proprietor', 'headteacher'] },
]

const FORMATS: Format[] = ['xlsx', 'csv', 'pdf']

export function ExportsTab({ role }: { role: string }) {
  const { terms, currentTermId } = useTerms()
  const { sections } = useSections()
  const [start, setStart] = useState(daysAgo(30))
  const [end, setEnd] = useState(isoDay(new Date()))
  const [termChoice, setTermChoice] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [busy, setBusy] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const termId = termChoice || (currentTermId ? String(currentTermId) : '')

  const run = async (dataset: Dataset, format: Format) => {
    setBusy(`${dataset.key}.${format}`)
    const params: Record<string, string> = {}
    if (dataset.need === 'dates') Object.assign(params, { start, end })
    if (dataset.need === 'term' || dataset.need === 'termSection') params.term_id = termId
    if (dataset.need === 'termOptional' && termChoice) params.term_id = termChoice
    if (dataset.need === 'termSection') params.section_id = sectionId
    const result = await downloadFile(`/exports/${dataset.key}.${format}`, `${dataset.key}.${format}`, params)
    setBusy('')
    if (!result.ok) setToast(result.message)
  }

  const blocked = (d: Dataset) =>
    (d.need === 'dates' && (!start || !end || end < start)) || (d.need === 'termSection' && (!termId || !sectionId))

  return (
    <div className="space-y-5">
      <Panel title="Filters">
        <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-4">
          <DateField label="From" value={start} onChange={setStart} />
          <DateField label="To" value={end} onChange={setEnd} />
          <SelectField
            label="Term"
            value={termChoice}
            onChange={setTermChoice}
            placeholder="Current term"
            options={terms.map((t) => ({ value: String(t.id), label: t.label }))}
            className="block"
          />
          <SelectField
            label="Class"
            value={sectionId}
            onChange={setSectionId}
            placeholder="Choose a class"
            options={sections.map((s) => ({ value: String(s.id), label: s.full_name }))}
            className="block"
          />
        </div>
      </Panel>
      <Panel title="Downloads">
        <ul className="divide-y divide-ink-100 px-5 pb-2">
          {DATASETS.filter((d) => d.roles.includes(role)).map((d) => (
            <li key={d.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium text-ink-950">{d.title}</p>
                {d.need === 'dates' && <p className="text-[13px] text-ink-500">Uses the dates above</p>}
                {d.need === 'termSection' && <p className="text-[13px] text-ink-500">Needs a term and a class</p>}
                {d.need === 'termOptional' && <p className="text-[13px] text-ink-500">All terms unless one is chosen</p>}
              </div>
              <div className="flex gap-2">
                {FORMATS.map((f) => (
                  <Button
                    key={f}
                    size="sm"
                    variant="secondary"
                    disabled={blocked(d) || busy !== ''}
                    aria-label={`Download ${d.title} as ${f.toUpperCase()}`}
                    onClick={() => run(d, f)}
                  >
                    <Download className="h-3.5 w-3.5" /> {busy === `${d.key}.${f}` ? 'Preparing' : f.toUpperCase()}
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Panel>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
