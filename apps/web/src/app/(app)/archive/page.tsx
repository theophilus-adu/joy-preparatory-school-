'use client'

import { useEffect, useMemo, useState } from 'react'
import { Badge, PageHeader, StatCard, Tabs } from '@/components/ui'
import { AttendanceView, TeachingView } from '@/components/archive/other-views'
import { FeesView } from '@/components/archive/fees-view'
import { PupilLookup } from '@/components/archive/pupil-lookup'
import { ResultsView } from '@/components/archive/results-view'
import type { ArchiveYear } from '@/components/archive/types'
import { Panel, SelectField } from '@/components/reports/shared'
import { useStore } from '@/lib/store'
import { useApi } from '@/lib/use-api'
import { formatDate, formatGHS } from '@/lib/utils'

type Tab = 'overview' | 'results' | 'fees' | 'attendance' | 'teaching' | 'pupils'

const TABS: { key: Tab; label: string; academic: boolean; money?: boolean }[] = [
  { key: 'overview', label: 'Overview', academic: false },
  { key: 'results', label: 'Results', academic: true },
  { key: 'fees', label: 'Fees', academic: false, money: true },
  { key: 'attendance', label: 'Attendance', academic: true },
  { key: 'teaching', label: 'Teaching', academic: true },
  { key: 'pupils', label: 'Find a pupil', academic: false },
]

export default function ArchivePage() {
  const { user, data } = useStore()
  const academic = user?.role === 'proprietor' || user?.role === 'headteacher'
  const years = useApi<ArchiveYear[]>('/api/archive/years')
  const [yearId, setYearId] = useState('')
  const [termId, setTermId] = useState('')
  const [chosen, setChosen] = useState<Tab | null>(null)
  const money = user?.role === 'proprietor' || user?.role === 'accountant'
  const tabs = TABS.filter((t) => (academic || !t.academic) && (money || !t.money))
  const tab = tabs.find((t) => t.key === chosen)?.key ?? 'overview'

  const list = useMemo(() => years.data ?? [], [years.data])
  const past = list.find((y) => !y.isCurrent) ?? list[0]
  useEffect(() => {
    if (!yearId && list.length) setYearId(String((past ?? list[0]).id))
  }, [list, past, yearId])
  const year = list.find((y) => String(y.id) === yearId)
  const term = year?.terms.find((t) => String(t.id) === termId) ?? year?.terms[0]
  useEffect(() => {
    if (year && !year.terms.some((t) => String(t.id) === termId)) setTermId(year.terms[0] ? String(year.terms[0].id) : '')
  }, [year, termId])

  const classes = useMemo(() => data.classes.map((c) => ({ id: c.id, name: c.name })), [data.classes])

  return (
    <>
      <PageHeader title="Past years" />
      <div className="no-print mb-5 flex flex-wrap items-end gap-3">
        <SelectField
          label="Academic year"
          value={yearId}
          onChange={setYearId}
          options={list.map((y) => ({ value: String(y.id), label: y.isCurrent ? `${y.name} (current)` : y.name }))}
        />
        {tab !== 'overview' && tab !== 'teaching' && tab !== 'pupils' && (
          <SelectField label="Term" value={term ? String(term.id) : ''} onChange={setTermId} options={(year?.terms ?? []).map((t) => ({ value: String(t.id), label: t.label }))} />
        )}
        {year && !year.isCurrent && <Badge tone="gray" className="mb-2">Read only</Badge>}
      </div>
      <div className="no-print mb-5">
        <Tabs value={tab} onChange={setChosen} tabs={tabs.map(({ key, label }) => ({ key, label }))} label="Records" />
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'pupils' && <PupilLookup academic={academic} />}
        {tab !== 'pupils' && (
          <>
            {years.loading && !list.length && <Panel title="Loading" loading />}
            {years.error && <Panel title="Past years" error={years.error} onRetry={years.reload} />}
            {year && tab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <StatCard label="Year" value={year.name} />
                  {year.pupilsWithResults !== null && <StatCard label="Pupils with results" value={String(year.pupilsWithResults)} />}
                  {year.billed !== null && <StatCard label="Billed" value={formatGHS(year.billed)} />}
                  {year.collected !== null && <StatCard label="Collected" value={formatGHS(year.collected)} />}
                </div>
                <Panel title="Terms">
                  <ul className="divide-y divide-ink-100 px-5 pb-3">
                    {year.terms.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                        <span className="font-medium text-ink-950">{t.label}</span>
                        <span className="text-ink-600">{formatDate(t.start)} to {formatDate(t.end)}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            )}
            {year && tab === 'results' && term && <ResultsView key={term.id} termId={term.id} termLabel={`${year.name} ${term.label}`} classes={classes} />}
            {year && tab === 'fees' && term && <FeesView key={term.id} termId={term.id} termLabel={`${year.name} ${term.label}`} classes={classes} />}
            {year && tab === 'attendance' && term && <AttendanceView key={term.id} termId={term.id} termLabel={`${year.name} ${term.label}`} />}
            {year && tab === 'teaching' && <TeachingView key={year.id} yearId={year.id} yearName={year.name} />}
          </>
        )}
      </div>
    </>
  )
}
