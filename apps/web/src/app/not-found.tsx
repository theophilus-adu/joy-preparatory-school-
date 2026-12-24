import Link from 'next/link'
import { Logo } from '@/components/logo'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
      <Logo className="h-12 w-12" />
      <h1 className="text-2xl font-semibold text-ink-950">Page not found</h1>
      <p className="max-w-sm text-sm text-ink-600">This page does not exist or has moved.</p>
      <Link href="/" className="link text-sm">
        Go to the home page
      </Link>
    </main>
  )
}
