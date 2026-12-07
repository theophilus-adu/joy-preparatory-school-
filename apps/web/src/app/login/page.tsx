'use client'

import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Logo, Wordmark } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button, Spinner } from '@/components/ui'
import { canAccessRoute } from '@/lib/rbac'
import { DEMO_ACCOUNTS, ROLE_LABELS, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export default function LoginPage() {
  const router = useRouter()
  const { ready, user, login } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)

  const goNext = () => {
    const next = new URLSearchParams(window.location.search).get('next')
    // Only honour a post-login destination the signed-in role can actually open.
    // This prevents a previous role's page (e.g. /finance) leaking into a new session.
    const safeNext = next && next.startsWith('/') && !next.startsWith('//') && user && canAccessRoute(user.role, next)
    router.replace(safeNext ? next : '/dashboard')
  }

  useEffect(() => {
    if (ready && user) goNext()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    // Small delay so the button state is visible; replace with the API call later.
    setTimeout(() => {
      if (!login(email, password)) {
        setError('That email and password don’t match a school account. Check for typing mistakes, or ask the Proprietor to reset your password.')
        setSubmitting(false)
      }
    }, 300)
  }

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-2">
      <aside className="hidden bg-navy-950 p-10 text-white lg:m-4 lg:flex lg:flex-col lg:justify-between lg:rounded-3xl xl:p-14">
        <Link href="/" className="w-fit rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-300">
          <Wordmark className="text-white [&_img]:drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
        </Link>
        <div className="max-w-md">
          <Logo className="h-16 w-16 drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
          <h1 className="mt-8 font-display text-[40px] leading-[1.1] text-white">The Anointed</h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/60">
            The school office for registers, results, report cards and fees, from Creche to JHS 3.
          </p>
        </div>
        <p className="text-xs text-white/40">Mankrong Junction, Central Region · Ghana</p>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Wordmark />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[13px] font-medium text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 sm:py-10">
          <div className="rounded-3xl border border-ink-200 bg-surface p-6 shadow-card sm:p-8">
          <h1 className="text-3xl font-semibold text-ink-950">Sign in</h1>
          <p className="mt-1.5 text-sm text-ink-500">Use your Joy Prep school account.</p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            <label className="block">
              <span className="label">Email</span>
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input type="email" className="input pl-9" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@joyprep.edu.gh" autoComplete="email" required />
              </span>
            </label>
            <label className="block">
              <span className="label">Password</span>
              <span className="relative block">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input pl-9 pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              {capsLock && <span className="mt-1.5 block text-[13px] font-medium text-amber-700">Caps Lock is on.</span>}
            </label>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner className="h-4 w-4" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-8 border-t border-ink-200 pt-5">
            <p className="mb-3 text-xs font-semibold text-ink-500">Demo accounts</p>
            <div className="grid grid-cols-1 gap-1.5 min-[400px]:grid-cols-2">
              {DEMO_ACCOUNTS.map((a) => {
                const selected = email === a.email
                return (
                  <button
                    key={a.email}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setEmail(a.email)
                      setPassword(a.password)
                      setError('')
                    }}
                    className={cn(
                      'min-w-0 rounded-xl border px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
                      selected ? 'border-gold-400 bg-gold-50' : 'border-ink-200 bg-surface hover:border-ink-300 hover:bg-ink-50',
                    )}
                  >
                    <p className="text-[13px] font-semibold text-ink-950">{ROLE_LABELS[a.role]}</p>
                    <p className={cn('truncate text-[11px]', selected ? 'text-gold-700' : 'text-ink-500')}>{a.email}</p>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-ink-400">Demo data is stored only in this browser.</p>
          </div>
        </div>
      </main>
    </div>
  )
}
