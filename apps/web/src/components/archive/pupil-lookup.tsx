'use client'

import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge, Card, CardHeader } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { formatGHS } from '@/lib/utils'
import { Panel, TableWrap } from '@/components/reports/shared'
import { ordinal } from './results-view'
import type { PupilHistory, PupilHit } from './types'

export function PupilLookup({ academic }: { academic: boolean }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 300)
    return () => clearTimeout(id)
  }, [text])
  const hits = useApi<PupilHit[]>(query.length >= 2 ? '/api/archive/pupils' : null, { q: query })
  const history = useApi<PupilHistory>(picked ? `/api/archive/pupils/${picked}` : null)

  return (
    <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
      <Card>
        <CardHeader title="Find a pupil" />
        <div className="px-5 pb-5">
          <label className="relative block">
            <span className="sr-only">Pupil name or index number</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input pl-9" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name or index number" />
          </label>
          <p className="mt-2 text-xs text-ink-500">Includes pupils who have left or graduated.</p>
          <ul className="mt-3 divide-y divide-ink-100">
            {(hits.data ?? []).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setPicked(p.id)}
                  className={`w-full rounded-md px-2 py-2.5 text-left hover:bg-ink-50 ${picked === p.id ? 'bg-ink-50' : ''}`}
                >
                  <p className="text-sm font-medium text-ink-950">{p.name}</p>
                  <p className="text-xs text-ink-500">
                    {p.indexNumber} · {p.className || 'No class'} · <span className="capitalize">{p.status}</span>
                  </p>
                </button>
              </li>
            ))}
          </ul>
          {query.length >= 2 && !hits.loading && !(hits.data ?? []).length && <p className="mt-3 text-sm text-ink-500">Nobody matches that.</p>}
        </div>
      </Card>

      <div>
        {!picked ? (
          <Card>
            <div className="px-5 py-10 text-center text-sm text-ink-500">Pick a pupil to see every term on record.</div>
          </Card>
        ) : (
          <Panel title={history.data?.name ?? 'Pupil'} loading={history.loading} error={history.error} onRetry={history.reload}>
            {history.data && (
              <div className="space-y-6 px-5 pb-5">
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-600">
                  <span>{history.data.indexNumber}</span>
                  <Badge tone={history.data.status === 'active' ? 'green' : 'gray'} className="capitalize">{history.data.status}</Badge>
                  <span>Now in {history.data.className || '–'}</span>
                </div>

                {history.data.moves.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink-950">Class history</h3>
                    <ul className="space-y-1 text-sm text-ink-700">
                      {history.data.moves.map((m) => (
                        <li key={m.year}>
                          {m.year}: {m.from || '–'} → {m.to || 'Left school'} <span className="capitalize text-ink-500">({m.outcome})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {academic && (
                  <div>
                    <h3 className="mb-2 text-sm font-semibold text-ink-950">Results</h3>
                    {!history.data.results.length ? (
                      <p className="text-sm text-ink-500">No results on record.</p>
                    ) : (
                      <div className="space-y-4">
                        {history.data.results.map((r) => (
                          <div key={r.termId} className="rounded-lg border border-ink-200">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-2.5 text-sm">
                              <p className="font-medium text-ink-950">{r.year} · {r.term} · {r.className}</p>
                              <p className="tabular-nums text-ink-600">
                                Average {r.average.toFixed(1)} · {ordinal(r.position)} of {r.classSize}
                              </p>
                            </div>
                            <TableWrap label={`${r.year} ${r.term} subjects`}>
                              <tbody className="divide-y divide-ink-100">
                                {r.subjects.map((s) => (
                                  <tr key={s.subject}>
                                    <td className="td">{s.subject}</td>
                                    <td className="td text-right tabular-nums">{s.total}</td>
                                    <td className="td text-right">{s.grade ?? '–'}</td>
                                    <td className="td text-right tabular-nums text-ink-500">{ordinal(s.position)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </TableWrap>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {history.data.fees && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink-950">Fees</h3>
                  {!history.data.fees.length ? (
                    <p className="text-sm text-ink-500">No invoices on record.</p>
                  ) : (
                    <TableWrap label="Fees by term">
                      <thead>
                        <tr className="border-y border-ink-200">
                          <th className="th">Term</th>
                          <th className="th text-right">Billed</th>
                          <th className="th text-right">Paid</th>
                          <th className="th text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100">
                        {history.data.fees.map((f) => (
                          <tr key={`${f.year}${f.term}`}>
                            <td className="td">{f.year} · {f.term}</td>
                            <td className="td text-right tabular-nums">{formatGHS(f.total)}</td>
                            <td className="td text-right tabular-nums">{formatGHS(f.paid)}</td>
                            <td className="td text-right tabular-nums">{formatGHS(f.balance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </TableWrap>
                  )}
                </div>
                )}
              </div>
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}
