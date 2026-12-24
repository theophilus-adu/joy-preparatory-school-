'use client'

import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Badge, Button, Card } from '@/components/ui'
import { cn } from '@/lib/utils'
import { cedis, type AdviceGroup, type AdviceItem } from './types'

const SHOWN = 4
const URGENCY: Record<number, { label: string; tone: 'red' | 'amber' | 'gray' }> = {
  3: { label: 'Now', tone: 'red' },
  2: { label: 'This week', tone: 'amber' },
  1: { label: 'Keep an eye', tone: 'gray' },
}

export interface RowActions {
  onAct: (item: AdviceItem) => void
  onDone: (item: AdviceItem) => void
  onDismiss: (item: AdviceItem, reason: 'known' | 'wrong' | 'later') => void
}

function Row({ item, open, onToggle, actions }: { item: AdviceItem; open: boolean; onToggle: () => void; actions: RowActions }) {
  const [dismissing, setDismissing] = useState(false)
  return (
    <li className="border-t border-ink-100">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400">
        <span className={cn('h-2 w-2 shrink-0 rounded-full', item.urgency === 3 ? 'bg-red-600' : item.urgency === 2 ? 'bg-amber-400' : 'bg-ink-300')} />
        <span className="min-w-0 flex-1 text-sm font-medium text-ink-950">{item.title}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 px-5 pb-4 pl-10">
          <ul className="space-y-1 text-[13px] text-ink-600">
            {item.why.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <p className="text-sm font-medium text-ink-950">{item.step}</p>
          <div className="flex flex-wrap items-center gap-2">
            {item.action.type === 'open' ? (
              <Link href={item.action.href ?? '/dashboard'} className="inline-flex items-center rounded-xl bg-brand-600 px-2.5 py-1.5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60">
                {item.action.label}
              </Link>
            ) : (
              <Button size="sm" onClick={() => actions.onAct(item)}>{item.action.label}</Button>
            )}
            {item.studentId && item.action.type !== 'open' && (
              <Link href={`/students/${item.studentId}`} className="rounded-xl border border-ink-200 px-2.5 py-1.5 text-[13px] font-semibold text-ink-800 transition-colors hover:bg-ink-50">See the pupil</Link>
            )}
            {item.action.type !== 'bank' && <Button write size="sm" variant="secondary" onClick={() => actions.onDone(item)}>I did this</Button>}
            <Button size="sm" variant="ghost" aria-expanded={dismissing} onClick={() => setDismissing((v) => !v)}>Hide</Button>
          </div>
          {dismissing && (
            <div className="flex flex-wrap gap-2">
              <Button write size="sm" variant="secondary" onClick={() => actions.onDismiss(item, 'later')}>For a week</Button>
              <Button write size="sm" variant="secondary" onClick={() => actions.onDismiss(item, 'known')}>I know already</Button>
              <Button write size="sm" variant="secondary" onClick={() => actions.onDismiss(item, 'wrong')}>It is not correct</Button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

export function Group({ group, startOpen, jump, onTextAll, actions }: { group: AdviceGroup; startOpen: boolean; jump: boolean; onTextAll: () => void; actions: RowActions }) {
  const [openId, setOpenId] = useState<string | null>(startOpen ? group.items[0]?.id ?? null : null)
  const [all, setAll] = useState(false)
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (jump) top.current?.scrollIntoView({ block: 'start' })
  }, [jump])

  const rows = all ? group.items : group.items.slice(0, SHOWN)
  const texts = group.items.filter((i) => i.action.type === 'sms').length
  const urgency = URGENCY[group.urgency] ?? URGENCY[1]
  return (
    <div ref={top} className="scroll-mt-24">
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink-950">{group.label}</h2>
        <Badge tone={urgency.tone}>{urgency.label}</Badge>
        <span className="ml-auto flex items-center gap-3 text-[13px] text-ink-500">
          {group.value !== null && <span className="font-semibold tabular-nums text-ink-950">{cedis(group.value)}</span>}
          {texts > 1 && <Button size="sm" variant="secondary" onClick={onTextAll}>Text all {texts}</Button>}
        </span>
      </div>
      <ul>
        {rows.map((item) => (
          <Row key={item.id} item={item} open={openId === item.id} onToggle={() => setOpenId(openId === item.id ? null : item.id)} actions={actions} />
        ))}
      </ul>
      {group.items.length > SHOWN && (
        <button onClick={() => setAll((v) => !v)} className="w-full border-t border-ink-100 px-5 py-2.5 text-[13px] font-semibold text-gold-600 transition-colors hover:bg-ink-50">
          {all ? 'Show fewer' : `Show all ${group.items.length}`}
        </button>
      )}
    </Card>
    </div>
  )
}
