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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Clocked in" value={clock(todayRow?.clock_in)} tone={todayRow?.is_late ? 'amber' : 'green'} hint={todayRow?.is_late ? 'Late today' : undefined} />
        <StatCard label="Clocked out" value={clock(todayRow?.clock_out)} />
        <StatCard label="Leave left" value={balance.data ? `${balance.data.annual_remaining} days` : '—'} hint={balance.data ? `of ${balance.data.annual_entitlement} annual days` : undefined} />
        <StatCard label="Leave used" value={balance.data ? `${balance.data.annual_used_or_pending} days` : '—'} tone="amber" />
      </div>

      <Card>
        <CardHeader title="Today" />
        <div className="flex flex-wrap items-center gap-3 px-5 pb-5">
          <Button onClick={() => act('clock-in')} disabled={busy || clockedIn}>
            <LogIn className="h-4 w-4" /> Clock in
          </Button>
          <Button variant="secondary" onClick={() => act('clock-out')} disabled={busy || !clockedIn || clockedOut}>
            <LogOut className="h-4 w-4" /> Clock out
          </Button>
          {busy && <span className="text-sm text-ink-500">Checking your location…</span>}
        </div>
      </Card>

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
