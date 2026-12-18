'use client'

import { LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Wordmark } from '@/components/logo'
import { Badge, Card, CardHeader, Spinner } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { useStore } from '@/lib/store'
import { cn, formatDate, formatGHS, gradeFor } from '@/lib/utils'

interface Overview {
  guardian: string
  school: string
  children: Child[]
}

interface Child {
  id: string
  studentId: string
  name: string
  className: string
  fees: {
    billed: number
    paid: number
    balance: number
    invoices: { number: string; term: string; total: number; paid: number; balance: number; dueDate: string }[]
    payments: { receipt: string; amount: number; date: string | null }[]
  }
  attendance: {
    present: number
    absent: number
    late: number
    excused: number
    days: number
    rate: number | null
    recent: { date: string; status: string }[]
  }
  results: { term: string; subjects: { subject: string; classScore: number; examScore: number }[] }[]
}

const STATUS_STYLE: Record<string, string> = {
  present: 'bg-emerald-600',
  late: 'bg-amber-400',
  excused: 'bg-gold-300',
  absent: 'bg-red-600',
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'red' }) {
  return (
    <div className="rounded-xl border border-ink-200 bg-surface px-4 py-3">
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className={cn('mt-1 text-lg font-semibold tabular-nums sm:text-2xl text-ink-950', tone === 'red' && 'text-red-700')}>{value}</p>
    </div>
  )
}

export default function ParentPage() {
  const router = useRouter()
  const { ready, family, mustChangePassword, logout } = useStore()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    if (ready && (!family || mustChangePassword)) router.replace('/login')
  }, [ready, family, mustChangePassword, router])

  useEffect(() => {
    if (!ready || !family || mustChangePassword) return
    apiClient
      .get<Overview>('/api/family/overview')
      .then((r) => setOverview(r.data))
      .catch((e) => setError(errorMessage(e)))
  }, [ready, family, mustChangePassword])

  const signOut = () => {
    logout()
    router.replace('/login')
  }

  if (!ready || !family || mustChangePassword || (!overview && !error)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <Spinner className="h-6 w-6 text-ink-500" />
      </div>
    )
  }

  const child = overview?.children[selected]

  return (
    <div className="min-h-screen bg-paper">
      <header className="bg-navy-950 text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Wordmark className="text-white [&_img]:drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
          <button
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {overview && overview.children.length === 0 && (
          <Card>
            <p className="px-5 py-8 text-center text-sm text-ink-500">No pupil is linked to this account.</p>
          </Card>
        )}

        {overview && overview.children.length > 1 && (
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pupils">
            {overview.children.map((c, i) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={i === selected}
                onClick={() => setSelected(i)}
                className={cn(
                  'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
                  i === selected ? 'border-gold-400 bg-gold-400 text-white' : 'border-ink-200 bg-surface text-ink-700 hover:bg-ink-50',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {child && (
          <>
            <div>
              <h1 className="text-2xl font-semibold text-ink-950">{child.name}</h1>
              <p className="mt-1 text-sm text-ink-500">
                {child.className} · {child.studentId}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Figure label="Fees balance" value={formatGHS(child.fees.balance)} tone={child.fees.balance > 0 ? 'red' : undefined} />
              <Figure label="Paid" value={formatGHS(child.fees.paid)} />
              <Figure label="Attendance" value={child.attendance.rate === null ? '—' : `${child.attendance.rate}%`} />
              <Figure label="Days absent" value={String(child.attendance.absent)} />
            </div>

            <Card>
              <CardHeader title="Results" />
              {child.results.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-ink-500">Report cards appear here once the school approves them.</p>
              ) : (
                <div className="space-y-5 px-5 pb-5">
                  {child.results.map((term) => (
                    <div key={term.term} className="overflow-x-auto">
                      <p className="mb-2 text-sm font-semibold text-ink-950">{term.term}</p>
                      <table className="w-full min-w-[420px] text-sm">
                        <thead>
                          <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-500">
                            <th className="py-2 font-semibold">Subject</th>
                            <th className="py-2 text-right font-semibold">Class</th>
                            <th className="py-2 text-right font-semibold">Exam</th>
                            <th className="py-2 text-right font-semibold">Total</th>
                            <th className="py-2 text-right font-semibold">Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink-100">
                          {term.subjects.map((s) => {
                            const total = s.classScore + s.examScore
                            return (
                              <tr key={s.subject}>
                                <td className="py-2 text-ink-900">{s.subject}</td>
                                <td className="py-2 text-right tabular-nums text-ink-700">{s.classScore}</td>
                                <td className="py-2 text-right tabular-nums text-ink-700">{s.examScore}</td>
                                <td className="py-2 text-right font-semibold tabular-nums text-ink-950">{total}</td>
                                <td className="py-2 text-right tabular-nums text-ink-700">{gradeFor(total).grade}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Fees" />
              <div className="overflow-x-auto px-5 pb-5">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-left text-xs uppercase tracking-wide text-ink-500">
                      <th className="py-2 font-semibold">Invoice</th>
                      <th className="hidden py-2 font-semibold sm:table-cell">Term</th>
                      <th className="py-2 text-right font-semibold">Total</th>
                      <th className="py-2 text-right font-semibold">Balance</th>
                      <th className="hidden py-2 text-right font-semibold sm:table-cell">Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {child.fees.invoices.map((i) => (
                      <tr key={i.number}>
                        <td className="py-2 text-ink-900">{i.number}</td>
                        <td className="hidden py-2 text-ink-700 sm:table-cell">{i.term}</td>
                        <td className="py-2 text-right tabular-nums text-ink-700">{formatGHS(i.total)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {i.balance > 0 ? <span className="font-semibold text-red-700">{formatGHS(i.balance)}</span> : <Badge tone="green">Paid</Badge>}
                        </td>
                        <td className="hidden py-2 text-right text-ink-700 sm:table-cell">{formatDate(i.dueDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {child.fees.payments.length > 0 && (
                  <ul className="mt-4 divide-y divide-ink-100 border-t border-ink-200 text-sm">
                    {child.fees.payments.map((p) => (
                      <li key={p.receipt} className="flex items-center justify-between py-2">
                        <span className="text-ink-700">
                          {p.receipt} {p.date && <span className="text-ink-500">· {formatDate(p.date)}</span>}
                        </span>
                        <span className="font-semibold tabular-nums text-ink-950">{formatGHS(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Attendance" />
              <div className="px-5 pb-5">
                <div className="flex flex-wrap gap-1.5">
                  {child.attendance.recent.map((r) => (
                    <span
                      key={r.date}
                      title={`${formatDate(r.date)} · ${r.status}`}
                      className={cn('h-6 w-6 rounded', STATUS_STYLE[r.status] ?? 'bg-ink-300')}
                    />
                  ))}
                </div>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                  <span>Present {child.attendance.present}</span>
                  <span>Late {child.attendance.late}</span>
                  <span>Excused {child.attendance.excused}</span>
                  <span>Absent {child.attendance.absent}</span>
                </p>
              </div>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}
