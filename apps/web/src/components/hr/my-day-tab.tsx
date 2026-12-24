'use client'

import { LogIn, LogOut } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, StatCard, Toast } from '@/components/ui'
import { formatDate } from '@/lib/utils'
import { call, useApi } from '@/lib/use-api'
import { clock, daysAgo, hasNoProfile, NoProfile, today } from './shared'
import { Card, CardHeader, ErrorNote, Loading } from '@/components/ui'

interface Day {
  date: string
  clock_in: string | null
  clock_out: string | null
  is_late: boolean
}

interface Balance {
  year: number
  annual_entitlement: number
  annual_used_or_pending: number
  annual_remaining: number
}

function position(): Promise<{ latitude?: number; longitude?: number }> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve({})
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    )
  })
}

export function MyDayTab() {
  const week = useApi<Day[]>('/hr/attendance/me', { start: daysAgo(13), end: today() })
  const balance = useApi<Balance>('/hr/leave/balance')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  if (week.error && hasNoProfile(week.error)) return <NoProfile />

  const todayRow = week.data?.find((d) => d.date === today())
  const clockedIn = !!todayRow
  const clockedOut = !!todayRow?.clock_out

  const act = async (kind: 'clock-in' | 'clock-out') => {
    setBusy(true)
    const where = await position()
    const result = await call('post', `/hr/attendance/${kind}`, where)
    setBusy(false)
    if (!result.ok) {
      setToast(result.message)
      return
    }
    setToast(kind === 'clock-in' ? 'Clocked in' : 'Clocked out')
    await week.reload()
  }

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{formatDate(today())}</p>
            <p className="mt-2 text-2xl font-semibold text-ink-950 sm:text-3xl">
              {clockedOut ? `Done for the day at ${clock(todayRow?.clock_out)}` : clockedIn ? `Clocked in at ${clock(todayRow?.clock_in)}` : 'You have not clocked in yet'}
            </p>
            <div className="mt-2 flex items-center gap-2 text-sm text-ink-500">
              {clockedIn && (todayRow?.is_late ? <Badge tone="amber">Late</Badge> : <Badge tone="green">On time</Badge>)}
              {busy ? <span>Checking your location…</span> : clockedOut ? <span>In {clock(todayRow?.clock_in)} · Out {clock(todayRow?.clock_out)}</span> : null}
            </div>
          </div>
          <div className="flex gap-3">
            <Button write size="lg" variant={clockedIn ? 'secondary' : 'primary'} onClick={() => act('clock-in')} disabled={busy || clockedIn} className="flex-1 sm:flex-none">
              <LogIn className="h-4 w-4" /> Clock in
            </Button>
            <Button write size="lg" variant={clockedIn && !clockedOut ? 'primary' : 'secondary'} onClick={() => act('clock-out')} disabled={busy || !clockedIn || clockedOut} className="flex-1 sm:flex-none">
              <LogOut className="h-4 w-4" /> Clock out
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="Leave left" value={balance.data ? `${balance.data.annual_remaining} days` : '—'} hint={balance.data ? `of ${balance.data.annual_entitlement} annual days` : undefined} tone="green" />
        <StatCard label="Leave used or pending" value={balance.data ? `${balance.data.annual_used_or_pending} days` : '—'} tone="amber" />
      </div>

      <Card>
        <CardHeader title="Last two weeks" />
        {week.loading ? (
          <Loading />
        ) : week.error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={week.error} onRetry={week.reload} />
          </div>
        ) : (week.data ?? []).length === 0 ? (
          <p className="px-5 pb-5 text-sm text-ink-500">No clock-ins recorded yet.</p>
        ) : (
          <div className="overflow-x-auto px-1 pb-3" role="region" aria-label="My recent attendance" tabIndex={0}>
            <table className="w-full text-left">
              <thead>
                <tr className="border-y border-ink-200">
                  <th className="th">Date</th>
                  <th className="th">In</th>
                  <th className="th">Out</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {week.data?.map((d) => (
                  <tr key={d.date}>
                    <td className="td font-medium text-ink-950">{formatDate(d.date)}</td>
                    <td className="td tabular-nums">{clock(d.clock_in)}</td>
                    <td className="td tabular-nums">{clock(d.clock_out)}</td>
                    <td className="td">{d.is_late ? <Badge tone="amber">Late</Badge> : <Badge tone="green">On time</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
