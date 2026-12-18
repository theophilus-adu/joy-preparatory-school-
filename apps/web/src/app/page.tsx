import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Logo, Wordmark } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'

const FACTS = [
  ['Levels', 'Creche to JHS 3'],
  ['Curriculum', 'GES subjects, 30% or 40% SBA'],
  ['Records', 'Attendance, results and report cards'],
  ['Office', 'Fees, receipts and staff accounts'],
]

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/apply"
            className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60"
          >
            Apply for admission
          </Link>
          <Link
            href="/login"
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60 focus-visible:ring-offset-2"
          >
            Staff sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-12 px-5 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16 lg:pt-20">
        <div>
          <p className="text-sm font-semibold text-gold-500">School management portal</p>
          <h1 className="mt-3 text-[44px] font-semibold leading-[1.05] text-ink-950 sm:text-6xl">
            The school office,
            <br />
            in one place.
          </h1>
          <Link
            href="/login"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60 focus-visible:ring-offset-2"
          >
            Sign in to the portal <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/apply" className="link mt-5 inline-block text-sm sm:ml-5">
            Apply for admission
          </Link>
        </div>

        <aside className="rounded-3xl bg-navy-950 p-7 text-white shadow-lift ring-1 ring-white/10 sm:p-9">
          <Logo className="h-14 w-14 drop-shadow-[0_0_1px_rgba(255,255,255,0.55)]" />
          <p className="mt-8 font-display text-2xl leading-snug">The Anointed</p>
          <dl className="mt-8 divide-y divide-white/10 border-t border-white/10 text-sm">
            {FACTS.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[92px_1fr] gap-4 py-3">
                <dt className="text-white/45">{label}</dt>
                <dd className="text-white/85">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </main>

      <footer className="border-t border-ink-200">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-6">
          <Wordmark />
          <p className="text-[13px] text-ink-500">© {new Date().getFullYear()} Joy Preparatory School · Mankrong Junction, Central Region</p>
        </div>
      </footer>
    </div>
  )
}
