'use client'

import { ArrowLeft, ArrowRight, Lock, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AppBackground } from '@/components/app-background'
import { Logo, Wordmark } from '@/components/logo'
import { Button, Spinner } from '@/components/ui'
import { DEMO_ACCOUNTS, ROLE_LABELS, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export default function LoginPage() {
  const router = useRouter()
  const { ready, user, login } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const goNext = () => {
    const next = new URLSearchParams(window.location.search).get('next')
    router.replace(next && next.startsWith('/') ? next : '/dashboard')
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
        setError('That email and password don’t match a school account.')
        setSubmitting(false)
      }
    }, 300)
  }

  return (
    <div className="relative min-h-screen">
      <AppBackground />
      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
        {/* Brand panel */}
        <div className="relative hidden lg:block">
          <div className="relative flex h-full flex-col justify-between p-12">
            <Link href="/" className="w-fit rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
              <Wordmark />
            </Link>
            <div className="max-w-md animate-fade-up">
              <div className="relative mb-10 w-fit">
                <span className="absolute inset-0 scale-150 rounded-full bg-electric-400/30 blur-3xl" />
                <Logo className="relative h-24 w-24 animate-float drop-shadow-[0_16px_40px_rgba(59,130,246,0.55)]" />
              </div>
              <p className="text-5xl font-extrabold leading-[1.05] tracking-tight text-ink-950">
                Knowledge, <br />
                Discipline <br />
                <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-electric-300 bg-clip-text text-transparent">and Joy.</span>
              </p>
              <p className="mt-6 leading-relaxed text-ink-600">Welcome back. Sign in to take registers, enter results and manage the school office.</p>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-ink-500">Adenta · Accra</p>
          </div>
        </div>

        {/* Form */}
        <div className="flex flex-col px-4 py-6 sm:px-10 sm:py-8">
          <div className="flex items-center justify-between">
            <div className="lg:hidden">
              <Wordmark />
            </div>
            <Link href="/" className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-ink-500 transition hover:text-cyan-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400">
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <div className="glass-strong glass-edge animate-fade-up rounded-3xl p-6 sm:p-8">
              <span className="mb-5 block h-1 w-12 rounded-full bg-gradient-to-r from-electric-400 to-cyan-400 shadow-[0_0_12px_rgba(56,189,248,0.7)]" />
              <h1 className="text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">Sign in</h1>
              <p className="mt-2 text-ink-500">Use your Joy Prep school account.</p>

              <form onSubmit={handleSubmit} className="mt-7 space-y-4">
                {error && (
                  <div role="alert" className="animate-fade-in rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
                    {error}
                  </div>
                )}
                <label className="block">
                  <span className="label">Email</span>
                  <span className="relative block">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                    <input type="email" className="input py-3 pl-10" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@joyprep.edu.gh" autoComplete="email" required />
                  </span>
                </label>
                <label className="block">
                  <span className="label">Password</span>
                  <span className="relative block">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                    <input type="password" className="input py-3 pl-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
                  </span>
                </label>
                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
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

              <div className="mt-8">
                <div className="mb-3 flex items-center gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-500">Demo accounts</span>
                  <span className="h-px flex-1 bg-ink-200" />
                </div>
                <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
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
                          'min-w-0 rounded-xl border px-3 py-2.5 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
                          selected
                            ? 'border-gold-400/60 bg-gold-400/15 shadow-[0_0_20px_-6px_rgba(59,130,246,0.8)]'
                            : 'border-ink-200 bg-ink-50 hover:-translate-y-0.5 hover:border-ink-400 hover:bg-ink-100',
                        )}
                      >
                        <p className="text-sm font-semibold text-ink-950">{ROLE_LABELS[a.role]}</p>
                        <p className={cn('truncate text-xs', selected ? 'text-gold-300' : 'text-ink-500')}>{a.email}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
