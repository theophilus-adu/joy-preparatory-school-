'use client'

import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { applyTheme, getStoredTheme, initTheme, THEME_KEY, type ThemeChoice } from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

/** Headless listener that keeps system changes and other tabs in sync. */
export function ThemeSync() {
  useEffect(() => {
    initTheme()

    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onSystem = () => {
      if (getStoredTheme() === 'system') initTheme()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY) initTheme()
    }

    media.addEventListener('change', onSystem)
    window.addEventListener('storage', onStorage)
    return () => {
      media.removeEventListener('change', onSystem)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  return null
}

export function ThemeToggle({ className, align = 'right' }: { className?: string; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<ThemeChoice>('system')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setChoice(getStoredTheme())
    const onTheme = () => setChoice(getStoredTheme())
    window.addEventListener('joyprep:theme', onTheme)
    return () => window.removeEventListener('joyprep:theme', onTheme)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const select = (next: ThemeChoice) => {
    applyTheme(next)
    setChoice(next)
    setOpen(false)
  }

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ink-200 bg-surface text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60"
        aria-label="Change appearance"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Appearance"
      >
        <Sun className="h-4 w-4 dark:hidden" />
        <Moon className="hidden h-4 w-4 dark:block" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Appearance"
          className={cn(
            'absolute top-[calc(100%+8px)] z-50 w-44 origin-top animate-drop-in rounded-2xl border border-ink-200 bg-surface p-1.5 shadow-lift',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <p className="px-3 pb-1.5 pt-1.5 text-[11px] font-semibold text-ink-400">Appearance</p>
          {OPTIONS.map(({ value, label, icon: Icon }) => {
            const active = choice === value
            return (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => select(value)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/50',
                  active ? 'bg-gold-50 text-gold-700' : 'text-ink-700 hover:bg-ink-100 hover:text-ink-950',
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                {active && <Check className="h-3.5 w-3.5" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
