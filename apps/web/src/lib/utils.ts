import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassRoom, Invoice, Payment, Score, Subject, Term } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Offered, non-archived subject that is taught at the given class level. */
export function subjectOfferedAt(subject: Subject, level: ClassRoom['level']) {
  return subject.active !== false && (subject.levels ?? []).includes(level)
}

/** Active subjects offered at a class level, in curriculum order. */
export function subjectsForLevel(subjects: Subject[], level: ClassRoom['level']) {
  return subjects.filter((subject) => subjectOfferedAt(subject, level))
}

export function formatGHS(amount: number) {
  return `GHS ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatDate(iso: string) {
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function toISODate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayISO() {
  return toISODate(new Date())
}

/** Most recent weekdays, newest first, including today if it is a weekday. */
export function recentSchoolDays(count: number, from = new Date()) {
  const days: string[] = []
  const d = new Date(from)
  while (days.length < count) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6) days.push(toISODate(d))
    d.setDate(d.getDate() - 1)
  }
  return days
}

export function uid(prefix = '') {
  return prefix + Math.random().toString(36).slice(2, 10)
}

export function initials(first: string, last: string) {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase()
}

export function ageFrom(dob: string) {
  const birth = new Date(dob)
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const m = now.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--
  return age
}

/** GES continuous assessment split. */
export function assessmentMax(weight: 30 | 40) {
  return { classMax: weight, examMax: 100 - weight }
}

/** Ghana BECE 9-point numerical grading scale (1 = best, 9 = fail). */
export const BECE_GRADES = [
  { grade: 1, min: 80, label: 'Distinction', remark: 'Excellent' },
  { grade: 2, min: 70, label: 'Very Good', remark: 'Very good work' },
  { grade: 3, min: 60, label: 'Good', remark: 'Good work' },
  { grade: 4, min: 55, label: 'Credit', remark: 'Satisfactory' },
  { grade: 5, min: 50, label: 'Credit', remark: 'Fair' },
  { grade: 6, min: 45, label: 'Pass', remark: 'Pass' },
  { grade: 7, min: 40, label: 'Pass', remark: 'Pass' },
  { grade: 8, min: 35, label: 'Fail', remark: 'Needs improvement' },
  { grade: 9, min: 0, label: 'Fail', remark: 'Needs serious support' },
] as const

export type BeceGrade = (typeof BECE_GRADES)[number]

export function beceGradeFor(total: number): BeceGrade {
  return BECE_GRADES.find((g) => total >= g.min) ?? BECE_GRADES[BECE_GRADES.length - 1]
}

// Backwards-compatible aliases for older imports.
export const GRADE_SCALE = BECE_GRADES
export const gradeFor = beceGradeFor

export function scoreTotal(s: Pick<Score, 'classScore' | 'examScore'>) {
  return s.classScore + s.examScore
}

export function averageTotal(scores: Pick<Score, 'classScore' | 'examScore'>[]) {
  if (!scores.length) return null
  return scores.reduce((sum, s) => sum + scoreTotal(s), 0) / scores.length
}

export function invoicePaid(invoice: Invoice, payments: Payment[]) {
  return payments
    .filter((p) => p.invoiceId === invoice.id && !p.voided)
    .reduce((sum, p) => sum + p.amount, 0)
}

/** Amount still owed after payments and approved waivers. */
export function invoiceBalance(invoice: Invoice, payments: Payment[]) {
  return Math.max(0, invoice.amount - (invoice.waiverAmount ?? 0) - invoicePaid(invoice, payments))
}

export function invoiceStatus(invoice: Invoice, payments: Payment[]) {
  if (invoiceBalance(invoice, payments) === 0) return 'paid' as const
  if (invoicePaid(invoice, payments) > 0) return 'partial' as const
  if (invoice.dueDate < todayISO()) return 'overdue' as const
  return 'unpaid' as const
}

export function feeStatusLabel(invoice: Invoice, payments: Payment[]) {
  const status = invoiceStatus(invoice, payments)
  if (status === 'paid') return 'Paid'
  if (status === 'partial') return 'Partial'
  return invoice.dueDate < todayISO() ? 'Owed (overdue)' : 'Owed'
}

export function isTermLocked(locked: boolean, override?: { by: string; at: string; note: string }) {
  return locked && !override
}

function csvCell(value: string | number) {
  const text = String(value)
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Human-friendly label for a submission state. */
export const SUBMISSION_LABEL: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Awaiting approval',
  approved: 'Approved',
  returned: 'Sent back',
}

export function termLabel(term: Term) {
  return term
}
