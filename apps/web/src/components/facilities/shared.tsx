'use client'

import { Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { EmptyState, ErrorNote, Loading } from '@/components/ui'
import { useStore } from '@/lib/store'
import { useApi, type CallResult } from '@/lib/use-api'
import { cn } from '@/lib/utils'

export interface Pupil {
  id: number
  index_number: string
  first_name: string
  last_name: string
  gender: 'male' | 'female'
  section_id: number | null
  section_name: string | null
  boarding_status: string
}

interface PupilPage {
  items: Pupil[]
  total: number
}

export interface PupilDirectory {
  pupils: Pupil[]
  byId: Map<number, Pupil>
  loading: boolean
  error: string
}

export interface TabProps {
  directory: PupilDirectory
  onChanged: () => void
  isManager: boolean
}

export const pupilName = (p: Pick<Pupil, 'first_name' | 'last_name'>) => `${p.first_name} ${p.last_name}`

export function usePupilDirectory(): PupilDirectory {
  const { data, error, loading } = useApi<PupilPage>('/students', { limit: 500 })
  return useMemo(() => {
    const pupils = data?.items ?? []
    return { pupils, byId: new Map(pupils.map((p) => [p.id, p])), loading, error }
  }, [data, loading, error])
}

export function useIsManager() {
  const { user } = useStore()
  return user?.role === 'proprietor' || user?.role === 'headteacher'
}

export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

export function useAction() {
  const { notify } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async <T,>(fn: () => Promise<CallResult<T>>, success?: string) => {
    setBusy(true)
    setError('')
    const result = await fn()
    setBusy(false)
    if (!result.ok) setError(result.message)
    else if (success) notify(success, 'info')
    return result
  }
  return { busy, error, setError, run }
}

export function DataBlock({
  loading,
  error,
  onRetry,
  empty,
  children,
}: {
  loading: boolean
  error: string
  onRetry: () => void
  empty?: { title: string; action?: ReactNode } | null
  children: ReactNode
}) {
  if (loading) return <Loading />
  if (error) return <div className="p-5"><ErrorNote message={error} onRetry={onRetry} /></div>
  if (empty) return <EmptyState title={empty.title} action={empty.action} />
  return <>{children}</>
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
      <input
        type="search"
        className="input pl-9"
        aria-label={label}
        placeholder="Search"
        value={value}
        maxLength={80}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function PupilPicker({
  label,
  pupils,
  value,
  onChange,
  accept,
}: {
  label: string
  pupils: Pupil[]
  value: Pupil | null
  onChange: (p: Pupil | null) => void
  accept?: (p: Pupil) => boolean
}) {
  const id = useId()
  const [q, setQ] = useState('')
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return []
    return pupils
      .filter((p) => (accept ? accept(p) : true))
      .filter((p) => `${p.first_name} ${p.last_name} ${p.index_number}`.toLowerCase().includes(needle))
      .slice(0, 8)
  }, [pupils, q, accept])

  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      {value ? (
        <div className="flex items-center justify-between gap-2 rounded-md border border-ink-300 bg-field px-3 py-2 text-sm">
          <span className="min-w-0 truncate text-ink-950">
            {pupilName(value)} <span className="text-ink-500">· {value.index_number}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setQ('')
            }}
            className="rounded p-0.5 text-ink-500 hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
            aria-label={`Clear ${label.toLowerCase()}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <input
            id={id}
            className="input"
            placeholder="Name or ID number"
            value={q}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => setQ(e.target.value)}
          />
          {q.trim() !== '' && (
            <ul className="mt-1 max-h-48 overflow-y-auto rounded-md border border-ink-200 bg-surface" aria-label={`${label} matches`}>
              {matches.length === 0 && <li className="px-3 py-2 text-sm text-ink-500">No match</li>}
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onChange(p)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-ink-50 focus:bg-ink-50 focus:outline-none"
                  >
                    <span className="truncate text-ink-950">{pupilName(p)}</span>
                    <span className="shrink-0 text-xs text-ink-500">{p.section_name ?? p.index_number}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export function ProgressBar({ value, max, tone }: { value: number; max: number; tone?: 'amber' | 'red' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value * 100) / max)) : 0
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded bg-ink-100"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className={cn('h-full', tone === 'red' ? 'bg-red-600' : tone === 'amber' ? 'bg-amber-400' : 'bg-gold-400')} style={{ width: `${pct}%` }} />
    </div>
  )
}

export const blankToNull = (value: string) => (value.trim() === '' ? null : value.trim())

export const isFuture = (iso: string, today: string) => iso > today

export function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>
}
