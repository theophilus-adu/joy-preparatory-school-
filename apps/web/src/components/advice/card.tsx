'use client'

import { ArrowRight, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Card, CardHeader } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'
import type { AdviceData } from './types'

export function AdviceCard() {
  const { data } = useApi<AdviceData>('/api/advice')
  const top = (data?.groups ?? []).filter((g) => g.urgency >= 2).slice(0, 3)
  if (top.length === 0) return null
  return (
    <Card className="mb-6 overflow-hidden">
      <CardHeader
        title="Do these first"
        action={<Link href="/advice" className="inline-flex items-center gap-1 text-[13px] font-semibold text-gold-600 hover:text-gold-700">See all <ArrowRight className="h-3.5 w-3.5" /></Link>}
      />
      <ul>
        {top.map((g) => (
          <li key={g.kind} className="border-t border-ink-100">
            <Link href={`/advice?show=${g.kind}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400">
              <span className={cn('h-2 w-2 shrink-0 rounded-full', g.urgency === 3 ? 'bg-red-600' : 'bg-amber-400')} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink-950">{g.items.length === 1 ? g.items[0].title : `${g.label}: ${g.items.length}`}</span>
                <span className="block text-[13px] text-ink-500">{g.items.length === 1 ? g.items[0].step : g.items[0].title}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
