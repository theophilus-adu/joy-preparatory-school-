'use client'

import { redirect } from 'next/navigation'

/** Legacy route kept for bookmarks. The gradebook now lives at /grades. */
export default function ResultsRedirectPage() {
  redirect('/grades')
}
