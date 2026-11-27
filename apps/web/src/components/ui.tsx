'use client'

import { X } from 'lucide-react'
import { forwardRef, useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn, initials } from '@/lib/utils'

type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger'

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg' }
>(function Button({ className, variant = 'primary', size = 'md', ...props }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 active:translate-y-px focus:outline-none focus-visible:ring-4 focus-visible:ring-gold-400/40 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:active:translate-y-0',
        size === 'sm' && 'px-3 py-1.5 text-[13px]',
        size === 'md' && 'px-4 py-2.5 text-sm',
        size === 'lg' && 'px-6 py-3 text-[15px]',
        variant === 'primary' &&
          'bg-gradient-to-b from-electric-300 to-electric-500 text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_8px_20px_-8px_rgba(59,130,246,0.7)] hover:from-[#7cb6fb] hover:to-electric-400 hover:shadow-[0_1px_0_rgba(255,255,255,0.3)_inset,0_10px_28px_-8px_rgba(59,130,246,0.85)] disabled:hover:from-electric-300 disabled:hover:to-electric-500',
        variant === 'dark' && 'border border-white/10 bg-navy-800 text-white shadow-[0_1px_0_rgba(255,255,255,0.08)_inset] hover:border-gold-400/40 hover:bg-[#1b4a8a]',
        variant === 'secondary' && 'border border-ink-200 bg-ink-100 text-ink-800 backdrop-blur-md hover:border-ink-400 hover:bg-ink-200 hover:text-ink-950',
        variant === 'ghost' && 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
        variant === 'danger' && 'bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_8px_20px_-8px_rgba(239,68,68,0.7)] hover:from-red-400 hover:to-red-500',
        className,
      )}
      {...props}
    />
  )
})

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('glass glass-edge rounded-2xl', className)}>{children}</div>
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink-950">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-7 flex animate-fade-up flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-gold-400">{eyebrow}</p>}
        <h1 className="text-[28px] font-bold leading-tight tracking-tight text-ink-950 sm:text-[32px]">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

const BADGE_TONES = {
  gray: 'bg-ink-100 text-ink-700 ring-white/10',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-400/25',
  amber: 'bg-amber-50 text-amber-700 ring-amber-400/25',
  red: 'bg-red-50 text-red-600 ring-red-400/25',
  blue: 'bg-gold-400/15 text-gold-300 ring-gold-400/30',
  dark: 'bg-navy-800 text-white ring-white/10',
}

export function Badge({ tone = 'gray', children, className, dot }: { tone?: keyof typeof BADGE_TONES; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', BADGE_TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  )
}

const STAT_TONES = {
  brand: { icon: 'from-electric-300/30 to-electric-500/10 text-gold-300 ring-gold-400/30', glow: 'bg-electric-400', line: 'from-electric-400 via-cyan-400 to-transparent' },
  green: { icon: 'from-emerald-400/30 to-emerald-500/10 text-emerald-700 ring-emerald-400/30', glow: 'bg-emerald-400', line: 'from-emerald-400 via-emerald-300 to-transparent' },
  amber: { icon: 'from-cyan-400/30 to-electric-500/10 text-cyan-300 ring-cyan-400/30', glow: 'bg-cyan-400', line: 'from-cyan-400 via-electric-300 to-transparent' },
  red: { icon: 'from-red-400/30 to-red-500/10 text-red-600 ring-red-400/30', glow: 'bg-red-400', line: 'from-red-400 via-red-300 to-transparent' },
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
  featured,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon: ReactNode
  tone?: 'brand' | 'green' | 'amber' | 'red'
  featured?: boolean
}) {
  const t = STAT_TONES[tone]
  return (
    <div
      className={cn(
        'glass glass-edge lift group overflow-hidden rounded-2xl p-5',
        featured && 'border-gold-400/30 bg-[linear-gradient(140deg,rgba(37,99,235,0.42)_0%,rgba(22,59,112,0.5)_45%,rgba(11,27,51,0.55)_100%)]',
      )}
    >
      {/* soft corner glow, brightens on hover */}
      <div className={cn('pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl transition duration-500 group-hover:opacity-40', t.glow)} />
      {/* decorative rings */}
      <svg className="pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 text-white/[0.05] transition duration-700 group-hover:rotate-45" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-500">{label}</p>
          <p className="mt-2.5 truncate text-[28px] font-bold leading-none tracking-tight text-ink-950 tabular-nums">{value}</p>
          {hint && <p className="mt-2.5 text-xs leading-snug text-ink-500">{hint}</p>}
        </div>
        <div className={cn('rounded-xl bg-gradient-to-br p-2.5 ring-1 ring-inset transition duration-300 group-hover:scale-105', t.icon)}>{icon}</div>
      </div>
      {/* accent line */}
      <div className={cn('absolute inset-x-5 bottom-0 h-px bg-gradient-to-r opacity-60 transition-opacity duration-300 group-hover:opacity-100', t.line)} />
    </div>
  )
}

export function Avatar({ first, last, size = 'md' }: { first: string; last: string; size?: 'sm' | 'md' | 'lg' }) {
  const palette = [
    'bg-gradient-to-br from-electric-300 to-electric-500 text-white',
    'bg-gradient-to-br from-cyan-400 to-electric-400 text-navy-950',
    'bg-gradient-to-br from-navy-800 to-navy-700 text-cyan-300 ring-1 ring-inset ring-white/10',
    'bg-gradient-to-br from-indigo-400 to-electric-500 text-white',
    'bg-gradient-to-br from-sky-300 to-cyan-500 text-navy-950',
  ]
  const idx = (first.charCodeAt(0) + last.charCodeAt(0)) % palette.length
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-bold shadow-[0_4px_12px_-4px_rgba(0,0,0,0.5)]',
        size === 'sm' && 'h-8 w-8 text-[11px]',
        size === 'md' && 'h-10 w-10 text-[13px]',
        size === 'lg' && 'h-20 w-20 text-2xl ring-4 ring-navy-900',
        palette[idx],
      )}
    >
      {initials(first, last)}
    </span>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-in bg-[#030a16]/70 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className={cn(
          'glass-strong glass-edge relative flex max-h-[92vh] w-full animate-fade-up flex-col overflow-hidden rounded-t-3xl outline-none sm:rounded-3xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div data-dialog-chrome className="h-px w-full bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" />
        <div data-dialog-chrome className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
          <div>
            <h3 className="text-xl font-semibold tracking-tight text-ink-950">{title}</h3>
            {description && <p className="mt-1 text-sm text-ink-500">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-ink-500 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div data-dialog-chrome className="flex justify-end gap-2 border-t border-ink-200 bg-ink-50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, description }: { icon?: ReactNode; title: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && <div className="mb-4 rounded-2xl bg-gold-400/10 p-3.5 text-gold-300 ring-1 ring-inset ring-gold-400/25 shadow-glow-lg">{icon}</div>}
      <p className="text-lg font-semibold text-ink-950">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
    </div>
  )
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="glass inline-flex rounded-xl p-1 text-sm font-semibold" role="tablist">
      {options.map(([key, label]) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'rounded-lg px-4 py-1.5 transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
            value === key ? 'bg-gradient-to-b from-electric-300 to-electric-500 text-white shadow-[0_6px_16px_-6px_rgba(59,130,246,0.8)]' : 'text-ink-600 hover:text-ink-950',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Small themed loading spinner. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cn('relative inline-block h-5 w-5', className)} role="status" aria-label="Loading">
      <span className="absolute inset-0 rounded-full border-2 border-ink-200" />
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-cyan-400 border-r-electric-400" />
    </span>
  )
}

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => done.current(), 2600)
    return () => clearTimeout(t)
  }, [message])
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
      <div role="status" className="glass-strong pointer-events-auto flex max-w-full animate-fade-up items-center gap-3 rounded-full py-2.5 pl-3 pr-5 text-sm font-semibold text-ink-950">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-electric-400 text-[11px] text-white">✓</span>
        <span className="truncate">{message}</span>
      </div>
    </div>
  )
}
