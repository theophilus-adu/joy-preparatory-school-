import { WifiOff } from 'lucide-react'
import Link from 'next/link'

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-ink-200 bg-surface p-8 text-center shadow-card">
        <WifiOff className="mx-auto h-8 w-8 text-ink-500" aria-hidden />
        <h1 className="mt-4 text-xl font-semibold text-ink-950">This page is not saved on this phone</h1>
        <p className="mt-2 text-sm text-ink-500">Pages you have opened before work without internet. Open this one once while online, then it will be here next time.</p>
        <Link href="/dashboard" className="link mt-5 inline-block text-sm">Back to the dashboard</Link>
      </div>
    </main>
  )
}
