'use client'

import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { Wordmark } from '@/components/logo'
import { SchoolScene } from '@/components/school-scene'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button, Spinner } from '@/components/ui'
import { canAccessRoute } from '@/lib/rbac'
import { useStore } from '@/lib/store'

function safeDestination(next: string | null, role: Parameters<typeof canAccessRoute>[0]) {
  if (!next || !role) return null
  if (!next.startsWith('/') || next.startsWith('//') || /[\\\u0000-\u001f]/.test(next)) return null
  try {
    const url = new URL(next, window.location.origin)
    if (url.origin !== window.location.origin) return null
    const target = url.pathname + url.search
    return canAccessRoute(role, url.pathname) ? target : null
  } catch {
    return null
  }
}

export default function LoginPage() {
  const router = useRouter()
  const { ready, user, family, login, mustChangePassword, changePassword } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  const goNext = () => {
    const next = new URLSearchParams(window.location.search).get('next')
    if (family) return router.replace('/parent')
    router.replace(safeDestination(next, user?.role) ?? '/dashboard')
  }

  useEffect(() => {
    if (ready && (user || family) && !mustChangePassword) goNext()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, family, mustChangePassword])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    const result = await login(email.trim(), password)
    if (!result.ok) {
      setError(result.message ?? 'Sign-in failed. Please try again.')
      setSubmitting(false)
      return
    }
    setSubmitting(false)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('The two new passwords do not match.')
      return
    }
    setSubmitting(true)
    const result = await changePassword(password, newPassword)
    setSubmitting(false)
    if (!result.ok) setError(result.message ?? 'Could not change the password.')
  }

  if (ready && (user || family) && mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-paper px-5 py-10">
        <div className="w-full max-w-md rounded-2xl border border-ink-200 bg-surface p-6 shadow-card sm:p-8">
          <KeyRound className="h-8 w-8 text-gold-600" aria-hidden />
          <h1 className="mt-4 text-2xl font-semibold text-ink-950">Choose your own password</h1>
          <p className="mt-1.5 text-sm text-ink-500">
            You signed in with a temporary password. Pick a new one that only you know before you continue.
          </p>
          <form onSubmit={handleChangePassword} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            <label className="block">
              <span className="label">New password</span>
              <input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
              <span className="mt-1 block text-xs text-ink-500">At least 8 characters, with a letter and a number.</span>
            </label>
            <label className="block">
              <span className="label">Repeat new password</span>
              <input type="password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
            </label>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? <><Spinner className="h-4 w-4" /> Saving…</> : 'Save password and continue'}
            </Button>
          </form>
        </div>
      </main>
    )
  }

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-navy-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <SchoolScene className="absolute inset-0 h-full w-full" />
        <Image src="/school-campus.jpg" alt="" fill priority sizes="50vw" className="animate-drift object-cover object-[35%_50%]" />
        <div className="absolute inset-0 bg-navy-950/55" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy-950/85 via-transparent to-navy-950/85" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/60 via-navy-950/10 to-transparent" />
        <Link href="/" className="animate-rise relative z-10 w-fit rounded-md [animation-delay:100ms] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-300">
          <Wordmark className="text-white [&_img]:drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
        </Link>
        <div className="relative z-10 max-w-md">
          <span className="animate-rise mb-5 block h-0.5 w-14 origin-left rounded-full bg-gold-400 [animation-delay:350ms]" />
          <p className="animate-rise text-3xl font-semibold leading-tight text-white [animation-delay:450ms] drop-shadow-[0_2px_12px_rgba(8,20,40,0.7)]">The Anointed</p>
          <p className="animate-rise mt-3 text-[15px] leading-relaxed text-white/75 [animation-delay:650ms] drop-shadow-[0_1px_8px_rgba(8,20,40,0.7)]">Staff, parents and guardians sign in here.</p>
        </div>
        <p className="animate-rise relative z-10 text-xs text-white/60 [animation-delay:850ms]">Mankrong Junction, Central Region · Ghana</p>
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
          <div className="animate-rise rounded-2xl border border-ink-200 bg-surface p-6 shadow-card [animation-delay:250ms] sm:p-8">
          <h1 className="text-3xl font-semibold text-ink-950">Sign in</h1>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {offline && (
              <div role="status" className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <p>You are offline. Sign in with the email or phone number and password you last used on this phone to keep working with the saved data.</p>
              </div>
            )}
            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}
            <label className="block">
              <span className="label">Email or phone</span>
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input type="text" inputMode="email" className="input pl-9" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email or phone number" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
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

          <p className="mt-8 border-t border-ink-200 pt-5 text-xs leading-relaxed text-ink-500">
            Forgot your password? Ask the Proprietor to reset it.
          </p>
          </div>
        </div>
      </main>
    </div>
  )
}
