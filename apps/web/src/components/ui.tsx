'use client'

import { AlertCircle, X } from 'lucide-react'
import { forwardRef, useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react'
import { cn, initials } from '@/lib/utils'

type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger'

export function useBusy() {
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const run = useCallback(async (work: () => unknown) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    try {
      await work()
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])
  return [busy, run] as const
}

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; write?: boolean }
>(function Button({ className, variant = 'primary', size = 'md', write, onClick, disabled, ...props }, ref) {
  const [busy, run] = useBusy()
  const press = (e: MouseEvent<HTMLButtonElement>) => {
    const result: unknown = onClick?.(e)
    if (result instanceof Promise) void run(() => result)
  }
  return (
    <button
      ref={ref}
      data-write={write || undefined}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick ? press : undefined}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' && 'px-2.5 py-1.5 text-[13px]',
        size === 'md' && 'px-3.5 py-2 text-sm',
        size === 'lg' && 'px-5 py-2.5 text-sm',
        variant === 'primary' && 'bg-brand-600 text-white shadow-sm hover:bg-brand-700',
        variant === 'dark' && 'bg-navy-950 text-white hover:bg-navy-900',
        variant === 'secondary' && 'border border-ink-200 bg-surface text-ink-800 hover:border-ink-300 hover:bg-ink-50 hover:text-ink-950',
        variant === 'ghost' && 'text-ink-600 hover:bg-ink-100 hover:text-ink-950',
        variant === 'danger' && 'bg-red-600 text-white shadow-sm hover:bg-red-700',
        className,
      )}
      {...props}
    />
  )
})

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('min-w-0 rounded-2xl border border-ink-200 bg-surface shadow-card', className)}>{children}</div>
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight text-ink-950">{title}</h2>
        {description && description.length <= 34 && <p className="mt-0.5 text-[13px] text-ink-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHeader({ title, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
      <h1 className="min-w-0 text-2xl font-semibold leading-tight tracking-tight text-ink-950 sm:text-[28px]">{title}</h1>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

const BADGE_TONES = {
  gray: 'border-ink-200 bg-ink-100 text-ink-700',
  green: 'border-emerald-500/20 bg-emerald-50 text-emerald-700',
  amber: 'border-amber-500/20 bg-amber-50 text-amber-700',
  red: 'border-red-400/20 bg-red-50 text-red-700',
  blue: 'border-gold-400/25 bg-gold-50 text-gold-400',
  dark: 'border-navy-800 bg-navy-900 text-white',
}

export function Badge({ tone = 'gray', children, className, dot }: { tone?: keyof typeof BADGE_TONES; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold', BADGE_TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />}
      {children}
    </span>
  )
}

const TONE_EDGE = {
  brand: 'border-l-gold-400',
  green: 'border-l-emerald-600',
  amber: 'border-l-amber-400',
  red: 'border-l-red-600',
}

export function StatCard({
  label,
  value,
  hint,
  tone = 'brand',
  featured,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  tone?: 'brand' | 'green' | 'amber' | 'red'
  featured?: boolean
}) {
  return (
    <div className={cn('rounded-xl border border-l-[3px] border-ink-200 bg-surface px-4 py-3', TONE_EDGE[tone], featured && 'bg-ink-50')}>
      <p className="text-xs font-medium text-ink-500 sm:truncate">{label}</p>
      <p className="mt-1 truncate text-xl font-semibold leading-none text-ink-950 tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="mt-1.5 hidden truncate text-xs text-ink-500 sm:block">{hint}</p>}
    </div>
  )
}

export function Avatar({ first, last, size = 'md' }: { first: string; last: string; size?: 'sm' | 'md' | 'lg' }) {
  const palette = [
    'bg-gold-100 text-gold-700',
    'bg-emerald-100 text-emerald-800',
    'bg-amber-100 text-amber-800',
    'bg-red-100 text-red-700',
    'bg-ink-100 text-ink-700',
  ]
  const idx = (first.charCodeAt(0) + last.charCodeAt(0)) % palette.length
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        size === 'sm' && 'h-8 w-8 text-[11px]',
        size === 'md' && 'h-10 w-10 text-[13px]',
        size === 'lg' && 'h-20 w-20 text-2xl ring-2 ring-surface',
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
  confirm,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  wide?: boolean
  confirm?: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} data-confirm={confirm || undefined}>
      <div className="absolute inset-0 animate-fade-in bg-black/45" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[92vh] w-full animate-fade-up flex-col overflow-hidden rounded-t-2xl border border-ink-200 bg-surface shadow-lift outline-none sm:rounded-2xl',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div data-dialog-chrome className="flex items-center justify-between gap-4 border-b border-ink-100 px-5 py-4 sm:px-6">
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-ink-950">{title}</h3>
          </div>
          <button
            onClick={onClose}
            data-dismiss
            className="rounded-xl p-1 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {(description || children) && (
          <div className="overflow-y-auto px-5 py-5 sm:px-6">
            {description && <p className={cn('text-sm text-ink-600', children && 'mb-4')}>{description}</p>}
            {children}
          </div>
        )}
        {footer && <div data-dialog-chrome className="flex justify-end gap-2 border-t border-ink-100 bg-ink-50 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      {icon && <div className="mb-3 text-ink-400">{icon}</div>}
      <p className="text-[15px] font-semibold text-ink-950">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Field({
  label,
  children,
  className,
  hint,
  error,
  optional,
}: {
  label: string
  children: ReactNode
  className?: string
  /** Short helper text shown under the input. */
  hint?: ReactNode
  /** Validation message; replaces the hint and is announced to screen readers. */
  error?: string
  optional?: boolean
}) {
  return (
    <label className={cn('block', className)}>
      <span className="label">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-400">(optional)</span>}
      </span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-[13px] text-ink-500">{hint}</span>
      ) : null}
    </label>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-ink-200 bg-ink-100 p-1 text-[13px] font-medium" role="tablist">
      {options.map(([key, label]) => (
        <button
          key={key}
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'whitespace-nowrap rounded-lg px-3 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50',
            value === key ? 'bg-surface text-ink-950 shadow-card dark:bg-ink-200' : 'text-ink-500 hover:text-ink-950',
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
      <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-r-gold-500 border-t-gold-500" />
    </span>
  )
}

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => done.current(), Math.max(2600, message.length * 70))
    return () => clearTimeout(t)
  }, [message])
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 lg:bottom-6">
      <div role="status" className="pointer-events-auto flex max-w-full animate-fade-up items-center gap-2.5 rounded-xl border border-ink-200 bg-surface py-2.5 pl-3 pr-5 text-sm font-medium text-ink-950 shadow-lift">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] text-white">✓</span>
        <span className="min-w-0 break-words">{message}</span>
      </div>
    </div>
  )
}

/** Asks the person to confirm an action before it happens. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => unknown
  onCancel: () => void
  children?: ReactNode
}) {
  const [busy, run] = useBusy()
  return (
    <Modal
      open={open}
      confirm
      onClose={() => !busy && onCancel()}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy} data-dismiss>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={() => void run(onConfirm)} disabled={busy} write>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  )
}

/**
 * Sticky bar shown while a page has unsaved edits, so Save is always within
 * reach on long registers and marksheets, especially on phones.
 */
export function SaveBar({
  show,
  message = 'You have unsaved changes',
  detail,
  saveLabel = 'Save changes',
  onSave,
  onDiscard,
  saveDisabled,
}: {
  show: boolean
  message?: string
  detail?: ReactNode
  saveLabel?: string
  onSave: () => void | Promise<unknown>
  onDiscard?: () => void
  saveDisabled?: boolean
}) {
  if (!show) return null
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-3 lg:bottom-5">
      <div
        role="region"
        aria-label="Unsaved changes"
        className="pointer-events-auto flex w-full max-w-xl animate-fade-up flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-ink-200 bg-surface px-4 py-3 shadow-lift"
      >
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink-950">
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
            {message}
          </p>
          {detail && <p className="mt-0.5 text-[13px] text-ink-500">{detail}</p>}
        </div>
        <div className="flex gap-2">
          {onDiscard && (
            <Button variant="ghost" onClick={onDiscard}>
              Discard
            </Button>
          )}
          <Button onClick={onSave} disabled={saveDisabled} write>
            {saveLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Shown when someone switches away from edits that aren't saved yet. */
export function UnsavedChangesDialog({
  open,
  what = 'changes',
  onSave,
  onDiscard,
  onCancel,
  canSave = true,
}: {
  open: boolean
  /** What is unsaved, plural, e.g. "attendance marks" or "scores". */
  what?: string
  onSave: () => void | Promise<unknown>
  onDiscard: () => void
  onCancel: () => void
  canSave?: boolean
}) {
  return (
    <Modal
      open={open}
      confirm
      onClose={onCancel}
      title="Save before you continue?"
      description={`Your ${what} have not been saved yet. If you don’t save, they will be lost.`}
      footer={
        <>
          <Button variant="secondary" onClick={onDiscard}>
            Don’t save
          </Button>
          {canSave && <Button onClick={onSave} write>Save and continue</Button>}
        </>
      }
    />
  )
}

export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  label,
}: {
  value: T
  onChange: (v: T) => void
  tabs: { key: T; label: string }[]
  label: string
}) {
  const move = (index: number) => {
    const next = tabs[(index + tabs.length) % tabs.length]
    onChange(next.key)
    requestAnimationFrame(() => document.getElementById(`tab-${next.key}`)?.focus())
  }
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((tab, i) => (
        <button
          key={tab.key}
          id={`tab-${tab.key}`}
          role="tab"
          aria-selected={value === tab.key}
          tabIndex={value === tab.key ? 0 : -1}
          onClick={() => onChange(tab.key)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') move(i + 1)
            if (e.key === 'ArrowLeft') move(i - 1)
          }}
          className={cn(
            '-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:bg-ink-100',
            value === tab.key ? 'border-gold-400 text-ink-950' : 'border-transparent text-ink-500 hover:text-ink-950',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded bg-ink-100" />
      ))}
    </div>
  )
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline underline-offset-2">
          Retry
        </button>
      )}
    </div>
  )
}
