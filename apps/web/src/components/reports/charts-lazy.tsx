'use client'

import dynamic from 'next/dynamic'
import { Loading } from '@/components/ui'

const loading = () => <Loading rows={4} />

export const BarsChart = dynamic(() => import('./charts').then((m) => m.BarsChart), { ssr: false, loading })
export const TrendChart = dynamic(() => import('./charts').then((m) => m.TrendChart), { ssr: false, loading })
