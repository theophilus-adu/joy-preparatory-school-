'use client'

import { Bell, BookOpen, ClipboardCheck, Home, KeyRound, LogOut, MessageSquare, MoreHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Wordmark } from '@/components/logo'
import { Button, ErrorNote, Field, Modal, Tabs } from '@/components/ui'
import { cn } from '@/lib/utils'
import { TAB_LABEL, TAB_ORDER, type TabKey } from './types'

const PHONE_MAIN: { key: TabKey; icon: typeof Home }[] = [
  { key: 'overview', icon: Home },
  { key: 'notices', icon: Bell },
  { key: 'messages', icon: MessageSquare },
  { key: 'homework', icon: BookOpen },
]
const PHONE_MORE: TabKey[] = ['behaviour', 'feedback']

export function ParentHeader({ onPassword, onSignOut }: { onPassword: () => void; onSignOut: () => void }) {
  const button =
    'inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
  return (
    <header className="bg-navy-950 text-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <Wordmark className="text-white [&_img]:drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
        <div className="flex items-center gap-1">
          <button onClick={onPassword} className={button} aria-label="Change password">
            <KeyRound className="h-4 w-4" /> <span className="hidden sm:inline">Password</span>
          </button>
          <button onClick={onSignOut} className={button} aria-label="Sign out">
            <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  )
}

export function ParentTabs({ value, onChange, unread }: { value: TabKey; onChange: (t: TabKey) => void; unread: number }) {
  const [more, setMore] = useState(false)
  const label = (key: TabKey) => (key === 'messages' && unread > 0 ? `${TAB_LABEL[key]} (${unread})` : TAB_LABEL[key])
  const moreActive = PHONE_MORE.includes(value)

  return (
    <>
      <div className="hidden md:block">
        <Tabs label="Family portal" value={value} onChange={onChange} tabs={TAB_ORDER.map((key) => ({ key, label: label(key) }))} />
      </div>
      <nav
        aria-label="Family portal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {more && (
          <div className="absolute bottom-full right-2 mb-2 w-44 overflow-hidden rounded-lg border border-ink-200 bg-surface shadow-lift">
            {PHONE_MORE.map((key) => (
              <button
                key={key}
                onClick={() => {
                  onChange(key)
                  setMore(false)
                }}
                className={cn('block w-full px-4 py-3 text-left text-sm hover:bg-ink-50', value === key ? 'font-semibold text-ink-950' : 'text-ink-700')}
              >
                {TAB_LABEL[key]}
              </button>
            ))}
          </div>
        )}
        <ul className="grid grid-cols-5">
          {PHONE_MAIN.map(({ key, icon: Icon }) => (
            <li key={key}>
              <button
                onClick={() => {
                  onChange(key)
                  setMore(false)
                }}
                aria-current={value === key ? 'page' : undefined}
                className={cn('relative flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium', value === key ? 'text-gold-600' : 'text-ink-500')}
              >
                <Icon className="h-5 w-5" />
                {TAB_LABEL[key]}
                {key === 'messages' && unread > 0 && (
                  <span className="absolute right-[26%] top-1.5 h-2 w-2 rounded-full bg-red-600" aria-label={`${unread} unread`} />
                )}
              </button>
            </li>
          ))}
          <li>
            <button
              onClick={() => setMore((v) => !v)}
              aria-expanded={more}
              className={cn('flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium', moreActive ? 'text-gold-600' : 'text-ink-500')}
            >
              {moreActive ? <ClipboardCheck className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
              {moreActive ? TAB_LABEL[value] : 'More'}
            </button>
          </li>
        </ul>
      </nav>
    </>
  )
}

export function PasswordDialog({ onClose, onChange }: { onClose: () => void; onChange: (current: string, next: string) => Promise<{ ok: boolean; message?: string }> }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (next !== repeat) {
      setError('The two new passwords do not match.')
      return
    }
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) {
      setError('Use at least 8 characters, with a letter and a number.')
      return
    }
    setBusy(true)
    const result = await onChange(current, next)
    setBusy(false)
    if (result.ok) setDone(true)
    else setError(result.message ?? 'Could not change the password.')
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Change password"
      footer={
        done ? (
          <Button onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="password-form" disabled={busy || !current || !next || !repeat}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </>
        )
      }
    >
      {done ? (
        <p className="text-sm text-ink-800">Your password has been changed.</p>
      ) : (
        <form id="password-form" onSubmit={submit} className="space-y-4">
          {error && <ErrorNote message={error} />}
          <Field label="Current password">
            <input type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
          </Field>
          <Field label="New password" hint="At least 8 characters, with a letter and a number.">
            <input type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Repeat new password">
            <input type="password" className="input" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" required />
          </Field>
        </form>
      )}
    </Modal>
  )
}
