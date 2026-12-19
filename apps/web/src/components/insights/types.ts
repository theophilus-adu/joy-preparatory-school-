export type Flag = { kind: 'failing' | 'repeat_risk' | 'dropped' | 'improved' | 'attendance'; detail: string }

export type SubjectRow = {
  subjectId: string
  subject: string
  scored: number
  average: number
  highest: number
  lowest: number
  passRate: number
  top: { studentId: string; name: string; total: number }[]
}

export type PupilRow = {
  studentId: string
  name: string
  indexNumber: string
  position: number | null
  classSize: number | null
  average: number | null
  trend: number | null
  suggestedRemark: string | null
  flags: Flag[]
  subjects: { subjectId: string; subject: string; total: number; grade: string | null; position: number }[]
}

export type ClassInsights = {
  classId: string
  className: string
  term: string
  pupilCount: number
  scoredCount: number
  fullAccess: boolean
  average: number | null
  subjects: SubjectRow[]
  toppers: { studentId: string; name: string; average: number; position: number }[]
  attention: ({ studentId: string; name: string } & Flag)[]
  pupils: PupilRow[]
}

export type ClassSummary = {
  classId: string
  className: string
  pupilCount: number
  scoredCount: number
  fullAccess: boolean
  average: number | null
  topper: { studentId: string; name: string; average: number; position: number } | null
  attentionCount: number
  weakestSubject: string | null
  strongestSubject: string | null
}

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export const FLAG_LABEL: Record<Flag['kind'], string> = {
  repeat_risk: 'Promotion risk',
  failing: 'Failing subjects',
  attendance: 'Low attendance',
  dropped: 'Marks dropped',
  improved: 'Improved',
}

export const FLAG_TONE: Record<Flag['kind'], 'red' | 'amber' | 'green'> = {
  repeat_risk: 'red',
  failing: 'red',
  attendance: 'amber',
  dropped: 'amber',
  improved: 'green',
}
