'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { DAYS, hhmm, slotKey, slotsOf, visibleDays, type Entry } from './shared'

export function TimetableGrid({
  entries,
  title,
  subtitle,
  onPick,
}: {
  entries: Entry[]
  title: (e: Entry) => string
  subtitle: (e: Entry) => string
  onPick?: (e: Entry) => void
}) {
  const days = visibleDays(entries)
  const slots = slotsOf(entries)
  const [day, setDay] = useState(() => {
    const weekday = new Date().getDay()
    return weekday >= 1 && weekday <= 5 ? weekday : 1
  })

  const cell = (e: Entry) => {
    const body = (
      <>
        <span className="block text-sm font-semibold text-ink-950">{title(e)}</span>
        <span className="block truncate text-xs text-ink-500">{subtitle(e)}</span>
        {e.room && <span className="block text-xs text-ink-400">{e.room}</span>}
      </>
    )
    return onPick ? (
      <button
        key={e.id}
        type="button"
        onClick={() => onPick(e)}
        className="block w-full rounded border border-gold-400/25 bg-gold-50 px-2.5 py-2 text-left transition-colors hover:border-gold-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
      >
        {body}
      </button>
    ) : (
      <div key={e.id} className="rounded border border-gold-400/25 bg-gold-50 px-2.5 py-2">
        {body}
      </div>
    )
  }

  const dayEntries = entries.filter((e) => e.day_of_week === day)

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr className="border-b border-ink-200">
              <th className="th w-28">Time</th>
              {days.map((d) => (
                <th key={d} className="th">{DAYS[d]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {slots.map((slot) => (
              <tr key={slot.key}>
                <td className="td align-top font-mono text-xs text-ink-500">{slot.start}–{slot.end}</td>
                {days.map((d) => (
                  <td key={d} className="whitespace-normal px-2 py-2 align-top">
                    <div className="space-y-1.5">
                      {entries.filter((e) => e.day_of_week === d && slotKey(e) === slot.key).map(cell)}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-ink-200 px-3 py-2" role="tablist" aria-label="Day">
          {days.map((d) => (
            <button
              key={d}
              role="tab"
              aria-selected={day === d}
              onClick={() => setDay(d)}
              className={cn(
                'shrink-0 rounded-md px-3 py-1.5 text-sm font-medium',
                day === d ? 'bg-navy-950 text-white' : 'text-ink-600 hover:bg-ink-100',
              )}
            >
              {DAYS[d].slice(0, 3)}
            </button>
          ))}
        </div>
        <ul className="space-y-2 p-3">
          {dayEntries.length === 0 && <li className="py-6 text-center text-sm text-ink-500">No lessons</li>}
          {dayEntries.map((e) => (
            <li key={e.id} className="flex gap-3">
              <span className="w-12 shrink-0 pt-2 font-mono text-xs text-ink-500">{hhmm(e.start_time)}</span>
              <div className="min-w-0 flex-1">{cell(e)}</div>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}
