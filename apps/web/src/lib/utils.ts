import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ClassRoom, GradeBand, GradeScales, Invoice, Payment, School, Score, Staff, Subject, Term } from './types'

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

export function isSchoolDay(school: School, iso = todayISO()) {
  const dow = new Date(`${iso}T00:00:00`).getDay()
  if (dow === 0 || dow === 6 || school.daysOff?.[iso]) return false
  const terms = Object.values(school.termDates).filter((t) => t?.start && t?.end)
  if (!terms.length) return true
  const term = terms.find((t) => t.start <= iso && iso <= t.end)
  return Boolean(term) && !(term?.holidays ?? []).includes(iso)
}

/** Most recent weekdays, newest first, including today if it is a weekday. */
export function recentSchoolDays(count: number, from = new Date(), skip: (iso: string) => boolean = () => false) {
  const days: string[] = []
  const d = new Date(from)
  while (days.length < count) {
    const dow = d.getDay()
    if (dow !== 0 && dow !== 6 && !skip(toISODate(d))) days.push(toISODate(d))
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

export const DEFAULT_GRADE_BANDS: GradeBand[] = [
  { grade: '1', min: 80, max: 100, remark: 'Highly proficient' },
  { grade: '2', min: 70, max: 79, remark: 'Proficient' },
  { grade: '3', min: 65, max: 69, remark: 'Good' },
  { grade: '4', min: 60, max: 64, remark: 'Credit' },
  { grade: '5', min: 55, max: 59, remark: 'Credit' },
  { grade: '6', min: 50, max: 54, remark: 'Pass' },
  { grade: '7', min: 45, max: 49, remark: 'Pass' },
  { grade: '8', min: 40, max: 44, remark: 'Weak pass' },
  { grade: '9', min: 0, max: 39, remark: 'Fail' },
]

export function gradeBands(level?: ClassRoom['level'], scales?: GradeScales): GradeBand[] {
  const bands = level === 'JHS' ? scales?.jhs : scales?.basic
  return [...(bands?.length ? bands : DEFAULT_GRADE_BANDS)].sort((a, b) => b.min - a.min)
}

export function gradeFor(total: number, level?: ClassRoom['level'], scales?: GradeScales): GradeBand {
  const bands = gradeBands(level, scales)
  const whole = Math.floor(Math.round(total * 1e6) / 1e6 + 0.5)
  return bands.find((g) => whole >= g.min) ?? bands[bands.length - 1]
}

export function gradeTone(band: GradeBand): 'green' | 'gray' | 'red' {
  return band.min >= 65 ? 'green' : band.max < 45 ? 'red' : 'gray'
}

export function round1(value: number) {
  return Math.round((value + Number.EPSILON) * 10) / 10
}

export function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function isComplete(s: Pick<Score, 'classScore' | 'examScore'>) {
  return s.classScore != null && s.examScore != null
}

export function scoreTotal(s: Pick<Score, 'classScore' | 'examScore'>) {
  return round1((s.classScore ?? 0) + (s.examScore ?? 0))
}

export function averageTotal(scores: Pick<Score, 'classScore' | 'examScore'>[]) {
  const complete = scores.filter(isComplete)
  if (!complete.length) return null
  return complete.reduce((sum, s) => sum + scoreTotal(s), 0) / complete.length
}

export function automaticClassRemark(average: number | null) {
  if (average === null) return ''
  if (average >= 80) return 'An outstanding term. Keep up the excellent work!'
  if (average >= 70) return 'Very good performance. Aim even higher next term.'
  if (average >= 60) return 'Good work. More focus will bring better results.'
  if (average >= 50) return 'Fair performance. Needs to put in more effort.'
  return 'Needs serious improvement. Extra support is recommended.'
}

export function automaticHeadRemark(average: number | null) {
  if (average === null) return ''
  if (average >= 70) return 'Excellent progress. Keep it up.'
  if (average >= 50) return 'Satisfactory progress.'
  return 'Must work harder next term.'
}

export function hasLeft(member: Pick<Staff, 'status'>) {
  return member.status === 'left'
}

export function isThisYear(invoice: Pick<Invoice, 'academicYear'>, school: Pick<School, 'academicYear'>) {
  return !invoice.academicYear || invoice.academicYear === school.academicYear
}

export function invoicePeriod(invoice: Pick<Invoice, 'academicYear' | 'term'>, school: Pick<School, 'academicYear'>) {
  return isThisYear(invoice, school) ? invoice.term : `${invoice.term}, ${invoice.academicYear}`
}

export function invoicePaid(invoice: Invoice, payments: Payment[]) {
  return round2(
    payments
      .filter((p) => p.invoiceId === invoice.id && !p.voided)
      .reduce((sum, p) => sum + p.amount, 0),
  )
}

/** Amount still owed after payments and approved waivers. */
export function invoiceBalance(invoice: Invoice, payments: Payment[]) {
  return Math.max(0, round2(invoice.amount - (invoice.waiverAmount ?? 0) - invoicePaid(invoice, payments)))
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
