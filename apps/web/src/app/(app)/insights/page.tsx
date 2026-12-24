'use client'

import { useEffect, useState } from 'react'
import { Attention, flaggedPupils } from '@/components/insights/attention'
import { Pupils } from '@/components/insights/pupils'
import { Toppers } from '@/components/insights/toppers'
import type { ClassInsights, ClassSummary } from '@/components/insights/types'
import { Card, CardHeader, EmptyState, ErrorNote, Loading, PageHeader, Segmented, Tabs } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { useStore } from '@/lib/store'
import { TERMS } from '@/lib/types'
import type { Term } from '@/lib/types'
import { cn } from '@/lib/utils'
import { BarChart3 } from 'lucide-react'

type Tab = 'toppers' | 'pupils' | 'attention'

export default function InsightsPage() {
  const { data } = useStore()
  const [term, setTerm] = useState<Term>(data.school.currentTerm)
  const [classId, setClassId] = useState('')
  const [tab, setTab] = useState<Tab>('toppers')
  const summary = useApi<ClassSummary[]>('/api/insights/classes', { term })
  const detail = useApi<ClassInsights>(classId ? '/api/insights/class' : null, { classId, term })

  const all = summary.data ?? []
  const marked = all.filter((c) => c.scoredCount > 0)
  const listed = marked.length > 0 ? marked : all
  const unmarked = all.length - listed.length

  useEffect(() => {
    if (listed.length && !listed.some((c) => c.classId === classId)) setClassId(listed[0].classId)
  }, [listed, classId])

  const current = detail.data
  const flagged = current ? flaggedPupils(current).attention.length : 0
  const tabs: { key: Tab; label: string }[] = [
    { key: 'toppers', label: 'Top in each subject' },
    { key: 'pupils', label: 'Pupils' },
    ...(current?.fullAccess ? [{ key: 'attention' as Tab, label: `Needs attention${flagged ? ` (${flagged})` : ''}` }] : []),
  ]
  const active = tabs.some((t) => t.key === tab) ? tab : 'toppers'

  return (
    <>
      <PageHeader
        title="Insights"
        actions={<Segmented value={term} onChange={setTerm} options={TERMS.map((t) => [t, t] as [Term, string])} />}
      />
      {summary.error && <ErrorNote message={summary.error} onRetry={summary.reload} />}
      {summary.loading && !summary.data && <Card><Loading rows={5} /></Card>}
      {summary.data && summary.data.length === 0 && (
        <Card>
          <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="No classes to show" description="Classes appear here once pupils are enrolled." />
        </Card>
      )}
      {summary.data && summary.data.length > 0 && (
        <div className="space-y-5">
          <div className="sm:hidden">
            <label className="label" htmlFor="insight-class">Class</label>
            <select id="insight-class" className="input" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {listed.map((c) => (
                <option key={c.classId} value={c.classId}>{c.className}</option>
              ))}
            </select>
          </div>
          <Card className="hidden sm:block">
            <CardHeader title="Classes" />
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Class</th>
                    <th className="th text-right">Marked</th>
                    <th className="th text-right">Average</th>
                    <th className="th">Top pupil</th>
                    <th className="th">Strongest</th>
                    <th className="th">Weakest</th>
                    <th className="th text-right">Flagged</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {listed.map((c) => (
                    <tr
                      key={c.classId}
                      className={cn('cursor-pointer', c.classId === classId && 'bg-ink-50')}
                      onClick={() => setClassId(c.classId)}
                    >
                      <td className="td">
                        <button
                          className="font-semibold text-ink-950 underline-offset-4 hover:underline focus:outline-none focus-visible:underline"
                          aria-pressed={c.classId === classId}
                          onClick={(e) => {
                            e.stopPropagation()
                            setClassId(c.classId)
                          }}
                        >
                          {c.className}
                        </button>
                      </td>
                      <td className="td text-right tabular-nums">{c.scoredCount}/{c.pupilCount}</td>
                      <td className="td text-right tabular-nums">{c.average?.toFixed(1) ?? '—'}</td>
                      <td className="td">{c.topper ? `${c.topper.name} (${c.topper.average.toFixed(1)})` : '—'}</td>
                      <td className="td">{c.strongestSubject ?? '—'}</td>
                      <td className="td">{c.weakestSubject ?? '—'}</td>
                      <td className="td text-right tabular-nums">{c.fullAccess ? c.attentionCount : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {unmarked > 0 && (
              <p className="border-t border-ink-100 px-5 py-3 text-[13px] text-ink-500">
                {unmarked} {unmarked === 1 ? 'class has' : 'classes have'} no marks for {term} yet.
              </p>
            )}
          </Card>

          {detail.error && <ErrorNote message={detail.error} onRetry={detail.reload} />}
          {detail.loading && !current && <Card><Loading rows={4} /></Card>}
          {current && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold tracking-tight text-ink-950">
                {current.className}
                <span className="ml-2 text-sm font-normal text-ink-500">
                  {current.scoredCount} of {current.pupilCount} pupils marked{current.average !== null ? ` · average ${current.average.toFixed(1)}` : ''}
                </span>
              </h2>
              <Tabs value={active} onChange={setTab} tabs={tabs} label="Class insight" />
              <div role="tabpanel" aria-labelledby={`tab-${active}`}>
                {active === 'toppers' && <Toppers data={current} />}
                {active === 'pupils' && <Pupils data={current} />}
                {active === 'attention' && <Attention data={current} />}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
