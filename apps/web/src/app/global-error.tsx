'use client'

import { useEffect } from 'react'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '20vh 24px', textAlign: 'center', color: '#0f1b2d', background: '#ffffff' }}>
        <h1 style={{ fontSize: 24, margin: 0 }}>Something went wrong</h1>
        <p role="alert" style={{ fontSize: 15 }}>The portal could not open. Try again.</p>
        <button type="button" onClick={() => reset()} style={{ fontSize: 15, padding: '10px 18px', borderRadius: 10, border: '1px solid #0f1b2d', background: '#0f1b2d', color: '#ffffff' }}>
          Try again
        </button>
      </body>
    </html>
  )
}
