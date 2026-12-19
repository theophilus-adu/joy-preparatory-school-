'use client'

import type { ReactNode } from 'react'
import { Badge, EmptyState } from '@/components/ui'

export interface StaffRow {
  id: number
  staff_number: string
  full_name: string
  role: string
  position: string
}

export interface LeaveRow {
  id: number
  staff_id: number
  leave_type: string
  start_date: string
  end_date: string
  days: number
  reason: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  decision_note: string | null
}

export const LEAVE_TYPES: { value: string; label: string }[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'sick', label: 'Sick' },
  { value: 'maternity', label: 'Maternity' },
  { value: 'paternity', label: 'Paternity' },
  { value: 'study', label: 'Study' },
  { value: 'compassionate', label: 'Compassionate' },
  { value: 'unpaid', label: 'Unpaid' },
]

export const leaveTypeLabel = (value: string) => LEAVE_TYPES.find((t) => t.value === value)?.label ?? value

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function clock(value: string | null | undefined) {
  return value ? value.slice(0, 5) : '—'
}

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function daysAgo(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function hasNoProfile(message: string) {
  return /staff profile/i.test(message)
}

export function LeaveStatusBadge({ status }: { status: LeaveRow['status'] }) {
  const tone = status === 'approved' ? 'green' : status === 'pending' ? 'amber' : status === 'rejected' ? 'red' : 'gray'
  return <Badge tone={tone} className="capitalize">{status}</Badge>
}

export function NoProfile(): ReactNode {
  return <EmptyState title="No staff record is linked to this account" />
}

export function leaveDays(start: string, end: string) {
  if (!start || !end || end < start) return 0
  let count = 0
  const day = new Date(`${start}T00:00:00`)
  const last = new Date(`${end}T00:00:00`)
  while (day <= last) {
    const weekday = day.getDay()
    if (weekday !== 0 && weekday !== 6) count += 1
    day.setDate(day.getDate() + 1)
  }
  return count
}
