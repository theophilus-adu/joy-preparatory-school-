import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' })

export const metadata: Metadata = {
  title: {
    default: 'Joy Preparatory School',
    template: '%s · Joy Preparatory School',
  },
  description: 'School management portal for Joy Preparatory School',
}

export const viewport: Viewport = {
  themeColor: '#071426',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="bg-navy-950 font-sans text-ink-950">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
