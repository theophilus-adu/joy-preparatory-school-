'use client'

import { Download, KeyRound, ScrollText, Search, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, Field, PageHeader, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import type { AuditEvent, Term } from '@/lib/types'
import { TERMS } from '@/lib/types'
import { downloadCSV, formatDateTime, isTermLocked } from '@/lib/utils'

const TONE_TONE = { info: 'blue', warning: 'amber', critical: 'red' } as const
const PAGE = 50

export default function AuditPage() {
  const { data, overrideTermLock } = useStore()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [tone, setTone] = useState('')
  const [term, setTerm] = useState<Term>(data.school.currentTerm)
  const [note, setNote] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [toast, setToast] = useState<string | null>(null)

  const events = useMemo(
    () => [...data.auditLog].sort((a, b) => b.at.localeCompare(a.at)),
    [data.auditLog],
  )
  const filtered = events.filter((e) => {
    const q = query.trim().toLowerCase()
    return (
      (!category || e.category === category) &&
      (!tone || e.tone === tone) &&
      (!q || `${e.actor} ${e.action} ${e.target} ${e.detail}`.toLowerCase().includes(q))
    )
  })

  const exportCSV = () =>
    downloadCSV('audit-log.csv', [
      ['Timestamp', 'Actor', 'Action', 'Target', 'Detail', 'Category', 'Tone'],
      ...filtered.map((e: AuditEvent) => [e.at, e.actor, e.action, e.target, e.detail, e.category, e.tone]),
    ])

  const termState = data.terms.find((t) => t.term === term)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Read-only record of financial, academic and security events"
        actions={<Button variant="secondary" onClick={exportCSV}><Download className="h-4 w-4" /> Export CSV</Button>}
      />

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Term lock override" description="Proprietor-only · written to this log" />
          <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
            <Field label="Term">
              <select className="input w-36" value={term} onChange={(e) => setTerm(e.target.value as Term)}>
                {TERMS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Current status">
              <div className="h-[42px] flex items-center"><Badge tone={locked ? 'red' : 'green'} dot>{locked ? 'Locked' : 'Open'}</Badge></div>
            </Field>
            <Field label="Reason for override" className="min-w-[240px] flex-1">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Approved correction after review" />
            </Field>
            <Button
              variant="danger"
              disabled={!note.trim() || (!locked && !termState?.gradesLocked)}
              onClick={async () => {
                if (!(await overrideTermLock(term, note.trim()))) return
                setNote('')
                setToast(`Override recorded for ${term}`)
              }}
            >
              <KeyRound className="h-4 w-4" /> Override lock
            </Button>
          </div>
          {termState?.override && (
            <p className="flex items-center gap-2 border-t border-ink-200 px-5 py-3 text-sm text-amber-700">
              <ShieldAlert className="h-4 w-4" />
              Previous override by {termState.override.by} on {formatDateTime(termState.override.at)} — {termState.override.note}
            </p>
          )}
        </Card>
        <Card>
          <CardHeader title="Log summary" description={`${events.length} recorded events`} />
          <ul className="divide-y divide-ink-100 px-4 pb-3">
            <li className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-600">Finance events</span><span className="font-semibold tabular-nums text-ink-950">{events.filter((e) => e.category === 'finance').length}</span></li>
            <li className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-600">Academic events</span><span className="font-semibold tabular-nums text-ink-950">{events.filter((e) => e.category === 'academic').length}</span></li>
            <li className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-600">Security events</span><span className="font-semibold tabular-nums text-ink-950">{events.filter((e) => e.category === 'security').length}</span></li>
            <li className="flex items-center justify-between py-2.5 text-sm"><span className="text-ink-600">Critical events</span><span className="font-semibold tabular-nums text-red-600">{events.filter((e) => e.tone === 'critical').length}</span></li>
          </ul>
        </Card>
      </div>

      <Card>
        <div className="grid gap-3 border-b border-ink-200 p-4 sm:grid-cols-3">
          <div className="relative sm:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input className="input pl-9" placeholder="Search actor, action or detail…" value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }} />
          </div>
          <select className="input" value={category} onChange={(e) => { setCategory(e.target.value); setShown(PAGE) }}>
            <option value="">All categories</option>
            <option value="finance">Finance</option>
            <option value="academic">Academic</option>
            <option value="security">Security</option>
            <option value="system">System</option>
          </select>
          <select className="input" value={tone} onChange={(e) => { setTone(e.target.value); setShown(PAGE) }}>
            <option value="">All severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={<ScrollText className="h-6 w-6" />} title="No events match" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">When</th>
                    <th className="th">Actor</th>
                    <th className="th">Action</th>
                    <th className="th hidden md:table-cell">Target</th>
                    <th className="th hidden xl:table-cell">Detail</th>
                    <th className="th">Category</th>
                    <th className="th">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {filtered.slice(0, shown).map((e) => (
                    <tr key={e.id}>
                      <td className="td whitespace-nowrap text-xs tabular-nums text-ink-500">{formatDateTime(e.at)}</td>
                      <td className="td whitespace-nowrap font-medium text-ink-950">{e.actor}</td>
                      <td className="td whitespace-nowrap font-medium text-ink-950">{e.action}</td>
                      <td className="td hidden max-w-[14rem] truncate text-sm text-ink-700 md:table-cell" title={e.target}>{e.target}</td>
                      <td className="td hidden max-w-[16rem] truncate text-sm text-ink-600 xl:table-cell" title={e.detail}>{e.detail}</td>
                      <td className="td whitespace-nowrap text-sm capitalize text-ink-600">{e.category}</td>
                      <td className="td whitespace-nowrap">
                        {e.tone === 'info' ? <span className="text-ink-300" aria-label="Normal">—</span> : <Badge tone={TONE_TONE[e.tone]} className="capitalize">{e.tone}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length > shown && (
              <div className="flex items-center justify-between gap-3 border-t border-ink-200 px-4 py-3 text-sm text-ink-500">
                <span>Showing {shown} of {filtered.length}</span>
                <Button size="sm" variant="secondary" onClick={() => setShown((n) => n + PAGE)}>Show more</Button>
              </div>
            )}
          </>
        )}
      </Card>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
