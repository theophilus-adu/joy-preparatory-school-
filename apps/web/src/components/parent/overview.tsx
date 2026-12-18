'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Badge, Card, CardHeader, ErrorNote } from '@/components/ui'
import { downloadFile, useApi } from '@/lib/use-api'
import { cn, formatDate, formatGHS, gradeFor } from '@/lib/utils'
import type { Child } from './types'

interface NativeFees {
  invoices: { id: number; number: string }[]
  payments: { id: number; receipt_number: string | null }[]
}

interface PublishedResult {
  term_id: number
  term: string
  average_score: number | null
  position: number | null
  class_size: number | null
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
      <p className={cn('mt-1 text-lg font-semibold tabular-nums text-ink-950 sm:text-2xl', tone === 'red' && 'text-red-700')}>{value}</p>
    </div>
  )
}

function PdfButton({ label, path, name, params, onError }: { label: string; path: string; name: string; params?: Record<string, number | string>; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        const result = await downloadFile(path, name, params)
        setBusy(false)
        if (!result.ok) onError(result.message)
      }}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-gold-600 hover:bg-ink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50 disabled:opacity-50"
    >
      <Download className="h-3.5 w-3.5" /> {label}
    </button>
  )
}

export function OverviewTab({ child }: { child: Child }) {
  const [error, setError] = useState('')

  return (
    <div className="space-y-5">
      {error && <ErrorNote message={error} />}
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
            {child.results.map((term) => {
              return (
                <div key={term.term} className="overflow-x-auto">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-ink-950">{term.term}</p>
                    <PdfButton label="Report card" path={`/api/family/children/${child.id}/report-card.pdf`} name={`report-card-${term.term}.pdf`} params={{ term: term.term }} onError={setError} />
                  </div>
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
              )
            })}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Fees" />
        <div className="px-5 pb-5">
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
              {child.fees.invoices.map((i) => {
                const id = i.id
                return (
                  <tr key={i.number}>
                    <td className="py-2 text-ink-900">
                      <span className="block">{i.number}</span>
                      {id !== undefined && (
                        <PdfButton label="PDF" path={`/portal/children/${child.id}/invoices/${id}/pdf`} name={`${i.number}.pdf`} onError={setError} />
                      )}
                    </td>
                    <td className="hidden py-2 text-ink-700 sm:table-cell">{i.term}</td>
                    <td className="py-2 text-right tabular-nums text-ink-700">{formatGHS(i.total)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {i.balance > 0 ? <span className="font-semibold text-red-700">{formatGHS(i.balance)}</span> : <Badge tone="green">Paid</Badge>}
                    </td>
                    <td className="hidden py-2 text-right text-ink-700 sm:table-cell">{formatDate(i.dueDate)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {child.fees.payments.length > 0 && (
            <ul className="mt-4 divide-y divide-ink-100 border-t border-ink-200 text-sm">
              {child.fees.payments.map((p) => {
                const id = p.id
                return (
                  <li key={p.receipt} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 text-ink-700">
                      {p.receipt} {p.date && <span className="text-ink-500">· {formatDate(p.date)}</span>}
                      {id !== undefined && (
                        <span className="ml-2">
                          <PdfButton label="Receipt" path={`/portal/children/${child.id}/payments/${id}/receipt`} name={`${p.receipt}.pdf`} onError={setError} />
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink-950">{formatGHS(p.amount)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Attendance" />
        <div className="px-5 pb-5">
          <div className="flex flex-wrap gap-1.5">
            {child.attendance.recent.map((r) => (
              <span key={r.date} title={`${formatDate(r.date)} · ${r.status}`} className={cn('h-6 w-6 rounded', STATUS_STYLE[r.status] ?? 'bg-ink-300')} />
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
    </div>
  )
}
