'use client'

import { useState } from 'react'
import { ComplaintForm, MyComplaints } from '@/components/communications/complaints'

export function FeedbackTab() {
  const [key, setKey] = useState(0)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ComplaintForm onSent={() => setKey((k) => k + 1)} />
      <MyComplaints refreshKey={key} />
    </div>
  )
}
