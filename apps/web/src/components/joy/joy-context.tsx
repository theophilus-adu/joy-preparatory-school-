'use client'

import dynamic from 'next/dynamic'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Logo } from '../logo'

interface JoyControls {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
}

const JoyContext = createContext<JoyControls | null>(null)

const JoyPanel = dynamic(() => import('./joy-panel').then((m) => m.JoyPanel), { ssr: false })

export function JoyProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const open = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])
  const toggle = useCallback(() => setOpen((o) => !o), [])
  const value = useMemo(() => ({ isOpen, open, close, toggle }), [isOpen, open, close, toggle])
  return (
    <JoyContext.Provider value={value}>
      {children}
      {isOpen && <JoyPanel onClose={close} />}
    </JoyContext.Provider>
  )
}

export function useJoy() {
  const value = useContext(JoyContext)
  if (!value) throw new Error('useJoy must be used inside JoyProvider')
  return value
}

export function JoyButton({ className, logoClassName }: { className?: string; logoClassName?: string }) {
  const { isOpen, toggle } = useJoy()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={isOpen}
      aria-label={isOpen ? 'Close Joy, the school assistant' : 'Talk to Joy, the school assistant'}
      title={isOpen ? 'Close Joy' : 'Talk to Joy'}
      className={cn(
        'group relative inline-flex shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2',
        className,
      )}
    >
      {isOpen && <span className="joy-halo" aria-hidden="true" />}
      <Logo className={cn('relative transition-transform duration-200 group-hover:scale-105 group-active:scale-95', logoClassName)} />
      <span
        aria-hidden="true"
        className={cn(
          'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-gold-400 transition-opacity',
          isOpen ? 'opacity-0' : 'opacity-100',
        )}
      />
    </button>
  )
}
