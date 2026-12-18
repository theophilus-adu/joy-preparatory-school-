'use client'

import { ReactNode } from 'react'
import { ServiceWorker } from '@/components/service-worker'
import { ThemeSync } from '@/components/theme-toggle'
import { StoreProvider } from '@/lib/store'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <StoreProvider>{children}</StoreProvider>
      <ThemeSync />
      <ServiceWorker />
    </>
  )
}
