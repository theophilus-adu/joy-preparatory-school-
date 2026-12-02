'use client'

import { redirect } from 'next/navigation'
import { useSearchParams } from 'next/navigation'

/** Legacy route kept for bookmarks. The finance module now lives at /finance. */
export default function FeesRedirectPage() {
  const params = useSearchParams()
  const query = params.toString()
  redirect(query ? `/finance?${query}` : '/finance')
}
