import { ArrowRight, ClipboardList, LogIn, Search } from 'lucide-react'
import Link from 'next/link'
import { Logo, Wordmark } from '@/components/logo'
import { ThemeToggle } from '@/components/theme-toggle'

const ENTRIES = [
  { href: '/apply', title: 'Apply for admission', text: 'Fill in the form for your child. The office will phone you.', icon: ClipboardList },
  { href: '/apply?track=1', title: 'Track an application', text: 'Use your tracking number and phone number.', icon: Search },
  { href: '/login', title: 'Sign in', text: 'Staff, parents and guardians.', icon: LogIn },
]

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-10 px-5 pb-16 pt-8 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16">
        <div>
          <Logo className="h-14 w-14" />
          <p className="mt-6 text-sm font-semibold text-gold-500">Mankrong Junction, Central Region</p>
          <h1 className="mt-2 text-[40px] font-semibold leading-[1.08] text-ink-950 sm:text-5xl">Joy Preparatory School</h1>
          <p className="mt-4 text-lg text-ink-600">The Anointed · Creche to JHS 3</p>
          <Link
            href="/apply"
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400/60 focus-visible:ring-offset-2"
          >
            Apply for admission <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <nav aria-label="Get started" className="divide-y divide-ink-200 overflow-hidden rounded-2xl border border-ink-200 bg-surface">
          {ENTRIES.map(({ href, title, text, icon: Icon }) => (
            <Link
              key={title}
              href={href}
              className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-ink-50 focus:outline-none focus-visible:bg-ink-50"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-ink-100 text-ink-700">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-ink-950">{title}</span>
                <span className="block text-sm text-ink-500">{text}</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-ink-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </nav>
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
