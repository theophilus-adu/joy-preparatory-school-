'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorNote, Loading, Toast } from '@/components/ui'
import { formatGHS } from '@/lib/utils'
import { downloadFile, useApi } from '@/lib/use-api'
import { hasNoProfile, MONTHS, NoProfile, num } from './shared'

interface Slip {
  payslip_id: number
  year: number
  month: number
  gross: number
  net: number
  status: string
}

export function PayslipsTab() {
  const { data, loading, error, reload } = useApi<Slip[]>('/hr/me/payslips')
  const [busy, setBusy] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  if (error && hasNoProfile(error)) return <NoProfile />

  const open = async (slip: Slip) => {
    setBusy(slip.payslip_id)
    const result = await downloadFile(`/payroll/payslips/${slip.payslip_id}/pdf`, `payslip-${slip.year}-${String(slip.month).padStart(2, '0')}.pdf`)
    setBusy(null)
    if (!result.ok) setToast(result.message)
  }

  return (
    <Card>
      <CardHeader title="My payslips" />
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : (data ?? []).length === 0 ? (
        <EmptyState title="No payslips yet" />
      ) : (
        <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="My payslips" tabIndex={0}>
          <table className="w-full text-left">
            <thead>
              <tr className="border-y border-ink-200">
                <th className="th">Month</th>
                <th className="th text-right">Gross</th>
                <th className="th text-right">Net</th>
                <th className="th">Status</th>
                <th className="th text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {data?.map((s) => (
                <tr key={s.payslip_id}>
                  <td className="td font-medium text-ink-950">
                    {MONTHS[s.month - 1]} {s.year}
                  </td>
                  <td className="td text-right tabular-nums">{formatGHS(num(s.gross))}</td>
                  <td className="td text-right font-semibold tabular-nums text-ink-950">{formatGHS(num(s.net))}</td>
                  <td className="td">
                    <Badge tone={s.status === 'paid' ? 'green' : 'amber'} className="capitalize">
                      {s.status}
                    </Badge>
                  </td>
                  <td className="td text-right">
                    <Button size="sm" variant="secondary" disabled={busy === s.payslip_id} onClick={() => open(s)} aria-label={`Download payslip for ${MONTHS[s.month - 1]} ${s.year}`}>
                      <Download className="h-3.5 w-3.5" /> {busy === s.payslip_id ? 'Preparing' : 'Download'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </Card>
  )
}
