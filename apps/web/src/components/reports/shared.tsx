'use client'

import { useMemo, type ReactNode } from 'react'
import { Card, CardHeader, EmptyState, ErrorNote, Loading } from '@/components/ui'
import { useApi } from '@/lib/use-api'

export interface YearOption {
  id: number
  name: string
  is_current: boolean
}

export interface TermOption {
  id: number
  academic_year_id: number
  number: number
  name: string
  start_date: string
  end_date: string
  is_current: boolean
}

export interface SectionOption {
  id: number
  class_id: number
  full_name: string
}

export interface ClassOption {
  id: number
  name: string
  rank: number
}

export function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function isoDay(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function daysAgo(days: number) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return isoDay(date)
}

export function useTerms() {
  const years = useApi<YearOption[]>('/setup/academic-years')
  const terms = useApi<TermOption[]>('/setup/terms')
  const options = useMemo(() => {
    const names = new Map((years.data ?? []).map((y) => [y.id, y.name]))
    return (terms.data ?? [])
      .slice()
      .sort((a, b) => b.start_date.localeCompare(a.start_date))
      .map((t) => ({ ...t, label: `${names.get(t.academic_year_id) ?? ''} · ${t.name}`.replace(/^ · /, '') }))
  }, [years.data, terms.data])
  const current = options.find((t) => t.is_current) ?? options[0]
  return {
    years: years.data ?? [],
    terms: options,
    currentTermId: current?.id,
    currentYearId: (years.data ?? []).find((y) => y.is_current)?.id ?? years.data?.[0]?.id,
    loading: years.loading || terms.loading,
    error: years.error || terms.error,
  }
}

export function useSections() {
  const sections = useApi<SectionOption[]>('/setup/sections')
  const classes = useApi<ClassOption[]>('/setup/classes')
  return { sections: sections.data ?? [], classes: classes.data ?? [] }
}

export function Panel({
  title,
  loading,
  error,
  onRetry,
  empty,
  action,
  children,
}: {
  title: string
  loading?: boolean
  error?: string
  onRetry?: () => void
  empty?: string | false
  action?: ReactNode
  children?: ReactNode
}) {
  return (
    <Card>
      <CardHeader title={title} action={action} />
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={onRetry} />
        </div>
      ) : empty ? (
        <EmptyState title={empty} />
      ) : (
        children
      )}
    </Card>
  )
}

export function TableWrap({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto px-1 pb-3" role="region" aria-label={label} tabIndex={0}>
      <table className="w-full text-left">{children}</table>
    </div>
  )
}

export function Filters({ children }: { children: ReactNode }) {
  return <div className="no-print mb-4 flex flex-wrap items-end gap-3">{children}</div>
}

export function SelectField<T extends string | number>({
  label,
  value,
  onChange,
  options,
  placeholder,
  className,
}: {
  label: string
  value: T | ''
  onChange: (v: string) => void
  options: { value: T; label: string }[]
  placeholder?: string
  className?: string
}) {
  return (
    <label className={className ?? 'block min-w-[10rem]'}>
      <span className="label">{label}</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type="date" className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export function TermSelect({
  terms,
  value,
  onChange,
}: {
  terms: { id: number; label: string }[]
  value: number | undefined
  onChange: (id: number) => void
}) {
  return (
    <SelectField
      label="Term"
      value={value ?? ''}
      onChange={(v) => onChange(Number(v))}
      options={terms.map((t) => ({ value: t.id, label: t.label }))}
    />
  )
}
