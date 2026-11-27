import { ArrowRight, BookOpen, CalendarCheck, GraduationCap, ShieldCheck, Users, Wallet } from 'lucide-react'
import Link from 'next/link'
import { AppBackground } from '@/components/app-background'
import { Logo, Wordmark } from '@/components/logo'

const FEATURES = [
  { icon: Users, title: 'Student records', text: 'Admissions, class lists, guardians and full profiles in one place.' },
  { icon: CalendarCheck, title: 'Daily attendance', text: 'Mark a register in seconds and catch absence patterns early.' },
  { icon: GraduationCap, title: 'Results & report cards', text: 'Enter class and exam scores, auto-grade, rank and print.' },
  { icon: Wallet, title: 'Fees & payments', text: 'Invoices, Mobile Money, cash and bank receipts, with arrears at a glance.' },
  { icon: BookOpen, title: 'Staff & classes', text: 'Teacher records and class assignments for every term.' },
  { icon: ShieldCheck, title: 'Role-based access', text: 'Proprietor, head, teachers and accounts each see only what they need.' },
]

const LEVELS = ['Creche', 'Nursery', 'Kindergarten', 'Primary', 'JHS']

const primaryCta =
  'group inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-electric-300 to-electric-500 px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_14px_34px_-12px_rgba(59,130,246,0.95)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_1px_0_rgba(255,255,255,0.3)_inset,0_18px_40px_-12px_rgba(59,130,246,1)] focus:outline-none focus-visible:ring-4 focus-visible:ring-gold-400/40'

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <AppBackground />

      <div className="relative z-10">
        {/* Hero */}
        <section className="relative">
          <header className="mx-auto max-w-6xl px-4 pt-4 sm:px-6">
            <div className="glass glass-edge flex items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
              <Wordmark />
              <Link
                href="/login"
                className="shrink-0 rounded-xl border border-ink-300 bg-ink-50 px-4 py-2 text-sm font-semibold text-ink-950 transition hover:border-gold-400/60 hover:text-cyan-300 hover:shadow-[0_0_20px_-6px_rgba(56,189,248,0.7)] focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 sm:px-5"
              >
                Staff sign in
              </Link>
            </div>
          </header>

          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:pb-32 lg:pt-24">
            <div className="animate-fade-up">
              <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-gold-300">
                <span className="h-1.5 w-1.5 animate-pulse-ring rounded-full bg-cyan-400" /> School management portal
              </p>
              <h1 className="text-[44px] font-extrabold leading-[1.02] tracking-tight text-ink-950 sm:text-6xl lg:text-7xl">
                Every child.
                <br />
                Every day.
                <br />
                <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-electric-300 bg-clip-text text-transparent">One portal.</span>
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-600">
                Students, attendance, results and fees for Joy Preparatory School, from Creche to JHS 3, in one simple place.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/login" className={primaryCta}>
                  Sign in to the portal <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="#features"
                  className="inline-flex items-center rounded-xl border border-ink-300 bg-ink-50 px-6 py-3.5 text-[15px] font-semibold text-ink-950 backdrop-blur-md transition hover:border-ink-500 hover:bg-ink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                >
                  What’s inside
                </a>
              </div>
            </div>

            {/* Crest feature */}
            <div className="relative mx-auto hidden aspect-square w-full max-w-sm lg:block">
              <div className="absolute inset-0 rotate-6 rounded-[48px] bg-gradient-to-br from-electric-400/40 to-cyan-400/10 blur-[2px]" />
              <div className="glass-strong glass-edge absolute inset-0 overflow-hidden rounded-[48px]">
                <div className="absolute inset-0 bg-grid [background-size:28px_28px] [mask-image:radial-gradient(circle_at_center,black,transparent_75%)]" />
                <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-electric-500/25 blur-3xl" />
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-6">
                <Logo className="h-40 w-40 animate-float drop-shadow-[0_20px_40px_rgba(59,130,246,0.5)]" />
                <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold-300">Knowledge · Discipline · Joy</p>
              </div>
            </div>
          </div>
        </section>

        {/* Levels strip */}
        <section className="border-y border-ink-200 bg-[linear-gradient(90deg,rgba(37,99,235,0.16),rgba(56,189,248,0.1),rgba(37,99,235,0.16))] backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-5 sm:px-6">
            {LEVELS.map((l, i) => (
              <span key={l} className="flex items-center gap-8 text-lg font-extrabold uppercase tracking-wide text-ink-950">
                {l}
                {i < LEVELS.length - 1 && <span className="hidden h-2 w-2 rotate-45 bg-cyan-400 shadow-[0_0_10px_rgba(56,189,248,0.9)] sm:block" />}
              </span>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-400">Built for the school office</p>
            <h2 className="mt-3 text-4xl font-extrabold tracking-tight text-ink-950">Everything in one place, and it works on a phone too.</h2>
          </div>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <div
                key={title}
                className={
                  i === 0
                    ? 'glass glass-edge lift group overflow-hidden rounded-3xl border-gold-400/30 bg-[linear-gradient(140deg,rgba(37,99,235,0.42)_0%,rgba(22,59,112,0.5)_45%,rgba(11,27,51,0.55)_100%)] p-7'
                    : 'glass glass-edge lift group overflow-hidden rounded-3xl p-7'
                }
              >
                <div className="mb-6 inline-flex rounded-2xl bg-gradient-to-br from-electric-300/30 to-electric-500/10 p-3 text-gold-300 ring-1 ring-inset ring-gold-400/30 transition duration-300 group-hover:scale-105">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-ink-950">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-500">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="glass-strong glass-edge relative overflow-hidden rounded-[32px] px-8 py-14 sm:px-14">
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(37,99,235,0.4)_0%,rgba(22,59,112,0.2)_50%,transparent_80%)]" />
            <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-6">
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">Ready for today’s register?</h2>
                <p className="mt-2 text-ink-600">Sign in with your school account to get started.</p>
              </div>
              <Link href="/login" className={primaryCta}>
                Sign in <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </section>

        <footer className="border-t border-ink-200 bg-[#050f1e]/60 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
            <Wordmark />
            <p className="text-sm text-ink-500">© {new Date().getFullYear()} Joy Preparatory School · Adenta, Accra</p>
          </div>
        </footer>
      </div>
    </div>
  )
}
