import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { IBM_Plex_Sans } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'

const sans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Joy Preparatory School',
    template: '%s · Joy Preparatory School',
  },
  description: 'School management portal for Joy Preparatory School, Mankrong Junction.',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f3f5' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1116' },
  ],
}

// Runs before first paint so a stored dark preference never flashes light.
const themeScript = `(function(){var d=false;try{var c=localStorage.getItem('joyprep:theme');d=c==='dark'||(c!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);}catch(e){d=window.matchMedia('(prefers-color-scheme: dark)').matches;}var r=document.documentElement;if(d){r.classList.add('dark');}r.dataset.theme=d?'dark':'light';r.style.colorScheme=d?'dark':'light';})();`

export const dynamic = 'force-dynamic'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <html lang="en" suppressHydrationWarning className={sans.variable}>
      <head>
        <script id="theme-init" nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="bg-paper font-sans text-ink-950 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
