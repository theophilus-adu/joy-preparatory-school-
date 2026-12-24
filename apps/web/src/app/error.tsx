'use client'

import { useEffect } from 'react'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center">
      <Logo className="h-12 w-12" />
      <h1 className="text-2xl font-semibold text-ink-950">Something went wrong</h1>
      <p role="alert" className="max-w-sm text-sm text-ink-600">This page could not be shown. Saved work is safe. Try again, or go back to the dashboard.</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => window.location.assign('/dashboard')}>
          Dashboard
        </Button>
        <Button onClick={() => reset()}>Try again</Button>
      </div>
    </main>
  )
}
