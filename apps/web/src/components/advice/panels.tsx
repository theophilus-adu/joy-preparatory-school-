'use client'

import Link from 'next/link'
import { Button, Card, CardHeader } from '@/components/ui'
import { cn } from '@/lib/utils'
import { cedis, shortDay, type AdviceData, type AdviceItem } from './types'

const DID: Record<string, string> = { sms: 'texted', message: 'messaged', done: 'marked done' }

const EDGE = { green: 'border-l-emerald-600', amber: 'border-l-amber-400', red: 'border-l-red-600', plain: 'border-l-gold-400' }

function Tile({ label, value, hint, tone = 'plain' }: { label: string; value: string | number; hint?: string; tone?: keyof typeof EDGE }) {
  return (
    <div className={cn('h-full rounded-xl border border-l-[3px] border-ink-200 bg-surface px-4 py-3', EDGE[tone])}>
      <p className="text-xs font-medium text-ink-500">{label}</p>
      <p className="mt-1 text-lg font-semibold leading-tight text-ink-950 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  )
}

export function Numbers({ data, onBank }: { data: AdviceData; onBank: () => void }) {
  const { fees, cash, attendance, average } = data.summary
  const change = attendance?.rate != null && attendance.before != null ? Math.round(attendance.rate - attendance.before) : null
  const cards = [
    fees && (
      <Tile
        key="fees"
        label="Fees in this term"
        value={`${Math.round(fees.rate)}%`}
        hint={fees.expected !== null ? `${cedis(fees.expected)} likely by ${shortDay(fees.until)}, from ${fees.basis}` : `${cedis(fees.collected)} of ${cedis(fees.billed)}`}
        tone={fees.rate >= 80 ? 'green' : 'amber'}
      />
    ),
    cash && (
      <button key="cash" onClick={onBank} className="rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
        <Tile
          label={cash.gap === null ? 'Will your money last?' : `By ${shortDay(cash.until)}`}
          value={cash.gap === null ? 'Enter balance' : cash.gap >= 1 ? `${cedis(cash.gap)} short` : `${cedis(-cash.gap)} left`}
          hint={cash.gap === null ? undefined : `Balance from ${shortDay(cash.bankOn ?? cash.until)}. Tap to update`}
          tone={cash.gap === null ? 'amber' : cash.gap >= 1 ? 'red' : 'green'}
        />
      </button>
    ),
    attendance?.rate != null && <Tile key="attendance" label="Attendance" value={`${Math.round(attendance.rate)}%`} hint={change ? `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} points` : `Last ${attendance.days} days`} tone={attendance.rate >= 90 ? 'green' : 'amber'} />,
    average != null && <Tile key="average" label="Average mark" value={average} tone={average >= 60 ? 'green' : average >= 50 ? 'amber' : 'red'} />,
  ].filter(Boolean)
  if (cards.length === 0) return null
  return <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">{cards}</div>
}

export function Results({ data }: { data: AdviceData }) {
  const { money, rows } = data.results
  if (rows.length === 0) return null
  return (
    <Card>
      <CardHeader title="What worked" />
      {money > 0 && <p className="px-5 pb-3 text-sm text-ink-800"><span className="text-xl font-semibold tabular-nums text-ink-950">{cedis(money)}</span> paid after you acted</p>}
      <ul className="pb-2 text-[13px]">
        {rows.map((r) => (
          <li key={`${r.kind}-${r.did}`} className="flex items-baseline justify-between gap-3 border-t border-ink-100 px-5 py-2.5">
            <span className="min-w-0 text-ink-700">{r.label}, {DID[r.did] ?? r.did}</span>
            <span className="shrink-0 font-semibold tabular-nums text-ink-950">{r.worked} of {r.checked} better</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Waiting({ items, onUndo }: { items: AdviceItem[]; onUndo: (item: AdviceItem) => void }) {
  if (items.length === 0) return null
  return (
    <Card>
      <CardHeader title="Done, waiting to see" />
      <ul className="max-h-80 overflow-y-auto pb-2 text-[13px]">
        {items.map((i) => (
          <li key={i.id} className="flex items-center gap-3 border-t border-ink-100 px-5 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block text-ink-900">{i.title}</span>
              {i.last && <span className="block text-ink-500">{[`You ${DID[i.last.did] ?? i.last.did} on ${shortDay(i.last.on)}`, i.last.next].filter(Boolean).join('. ')}</span>}
            </span>
            {i.last?.did === 'done' && <Button write size="sm" variant="ghost" onClick={() => onUndo(i)}>Undo</Button>}
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Gaps({ data }: { data: AdviceData }) {
  const gaps = data.summary.gaps
  if (gaps.length === 0) return null
  return (
    <Card>
      <CardHeader title="Record this to see more" />
      <ul className="pb-2 text-[13px]">
        {gaps.map((g) => (
          <li key={g.missing} className="border-t border-ink-100">
            <Link href={g.href} className="block px-5 py-2.5 transition-colors hover:bg-ink-50">
              <span className="font-semibold text-ink-950">{g.missing}</span>
              <span className="text-ink-600"> shows {g.gain}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
