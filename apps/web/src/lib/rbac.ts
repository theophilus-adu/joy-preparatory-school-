import type { AppData, SessionUser } from './types'
import { isTermLocked } from './utils'

export type Permission =
  | 'finance.view.analytics'
  | 'finance.view.detailed'
  | 'finance.record.payment'
  | 'finance.manage.structure'
  | 'finance.void.receipt'
  | 'finance.approve.waiver'
  | 'finance.request.waiver'
  | 'finance.view.expenses'
  | 'academic.view.all'
  | 'academic.edit.scores'
  | 'academic.submit.marks'
  | 'academic.approve.reports'
  | 'academic.lock.term'
  | 'academic.assign.teachers'
  | 'academic.manage.subjects'
  | 'academic.view.fee-status'
  | 'student.view.all'
  | 'student.view.assigned'
  | 'student.manage'
  | 'student.health.view'
  | 'student.health.edit'
  | 'staff.view'
  | 'staff.manage'
  | 'audit.view'
  | 'users.manage'
  | 'settings.edit'
  | 'term.override'
  | 'attendance.mark'
  | 'discipline.manage'

const ALL: Permission[] = [
  'finance.view.analytics', 'finance.view.detailed', 'finance.record.payment', 'finance.manage.structure',
  'finance.void.receipt', 'finance.approve.waiver', 'finance.request.waiver', 'finance.view.expenses',
  'academic.view.all', 'academic.edit.scores', 'academic.submit.marks', 'academic.approve.reports',
  'academic.lock.term', 'academic.assign.teachers', 'academic.manage.subjects', 'academic.view.fee-status', 'student.view.all',
  'student.view.assigned', 'student.manage', 'student.health.view', 'student.health.edit', 'staff.view', 'staff.manage', 'audit.view', 'users.manage',
  'settings.edit', 'term.override', 'attendance.mark', 'discipline.manage',
]

export const ROLE_PERMISSIONS: Record<SessionUser['role'], Permission[]> = {
  proprietor: [
    'finance.view.analytics',
    'finance.approve.waiver',
    'student.view.all',
    'student.health.view',
    'staff.view',
    'audit.view',
    'users.manage',
    'settings.edit',
    'academic.manage.subjects',
    'term.override',
  ],
  headteacher: [
    'academic.view.all',
    'academic.approve.reports',
    'academic.lock.term',
    'academic.assign.teachers',
    'academic.manage.subjects',
    'academic.view.fee-status',
    'student.view.all',
    'student.manage',
    'student.health.view',
    'student.health.edit',
    'staff.view',
    'staff.manage',
    'settings.edit',
    'discipline.manage',
  ],
  teacher: [
    'academic.edit.scores',
    'academic.submit.marks',
    'student.view.assigned',
    'student.health.view',
    'attendance.mark',
  ],
  accountant: [
    'finance.view.analytics',
    'finance.view.detailed',
    'finance.record.payment',
    'finance.manage.structure',
    'finance.void.receipt',
    'finance.request.waiver',
    'finance.view.expenses',
    'student.view.all',
  ],
}

export function hasPermission(user: SessionUser | null | undefined, permission: Permission) {
  if (!user) return false
  const granted = ROLE_PERMISSIONS[user.role]
  return granted === ALL || granted.includes(permission)
}

/** Route-level guard. Unknown routes are allowed; known prefixes are strictly checked. */
export function canAccessRoute(role: SessionUser['role'] | null | undefined, pathname: string) {
  if (!role) return false
  const rules: { prefix: string; roles: SessionUser['role'][] }[] = [
    { prefix: '/finance', roles: ['accountant', 'proprietor'] },
    { prefix: '/fees', roles: ['accountant', 'proprietor'] },
    { prefix: '/audit', roles: ['proprietor'] },
    { prefix: '/users', roles: ['proprietor'] },
    { prefix: '/approvals', roles: ['headteacher'] },
    { prefix: '/grades', roles: ['teacher', 'headteacher'] },
    { prefix: '/subjects', roles: ['proprietor', 'headteacher'] },
    { prefix: '/allocations', roles: ['proprietor', 'headteacher'] },
    { prefix: '/results/report', roles: ['proprietor', 'headteacher', 'teacher'] },
    { prefix: '/results', roles: ['teacher', 'headteacher'] },
    { prefix: '/attendance', roles: ['teacher', 'headteacher', 'proprietor'] },
    { prefix: '/staff', roles: ['headteacher', 'proprietor'] },
    { prefix: '/settings', roles: ['headteacher', 'proprietor'] },
    { prefix: '/admissions', roles: ['proprietor', 'headteacher'] },
    { prefix: '/promotion', roles: ['proprietor', 'headteacher', 'teacher'] },
    { prefix: '/archive', roles: ['proprietor', 'headteacher', 'accountant'] },
    { prefix: '/classwork', roles: ['proprietor', 'headteacher', 'teacher'] },
    { prefix: '/insights', roles: ['proprietor', 'headteacher', 'teacher'] },
    { prefix: '/facilities', roles: ['proprietor', 'headteacher', 'teacher'] },
    { prefix: '/reports', roles: ['proprietor', 'headteacher', 'accountant'] },
    { prefix: '/students', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
    { prefix: '/advice', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
    { prefix: '/dashboard', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
  ]
  const rule = rules.find((r) => pathname === r.prefix || pathname.startsWith(r.prefix + '/'))
  return !rule || rule.roles.includes(role)
}

/** Assignments that belong to the signed-in teacher. */
export function assignmentsFor(user: SessionUser | null | undefined, data: AppData) {
  if (!user || user.role !== 'teacher') return data.assignments
  return data.assignments.filter((a) => a.staffId === user.staffId)
}

/** Classes a teacher can see: subject allocations plus any class where they are the form teacher. */
export function classIdsFor(user: SessionUser | null | undefined, data: AppData) {
  const ids = new Set(assignmentsFor(user, data).map((a) => a.classId))
  if (user?.role === 'teacher') {
    for (const cls of data.classes) if (cls.teacherId === user.staffId) ids.add(cls.id)
  }
  return ids
}

export function subjectIdsFor(user: SessionUser | null | undefined, data: AppData) {
  return new Set(assignmentsFor(user, data).map((a) => a.subjectId))
}

export function canViewClass(user: SessionUser | null | undefined, data: AppData, classId: string) {
  if (!user) return false
  if (user.role !== 'teacher') return true
  return classIdsFor(user, data).has(classId)
}

export function canViewStudent(user: SessionUser | null | undefined, data: AppData, studentId: string) {
  const student = data.students.find((s) => s.id === studentId)
  return !!student && canViewClass(user, data, student.classId)
}

export function canViewReports(user: SessionUser | null | undefined, data: AppData, classId: string) {
  if (!user) return false
  if (user.role === 'teacher') return data.classes.some((c) => c.id === classId && !!c.teacherId && c.teacherId === user.staffId)
  return user.role === 'headteacher' || user.role === 'proprietor'
}

export function canEditScores(
  user: SessionUser | null | undefined,
  data: AppData,
  classId: string,
  subjectId: string,
  term: AppData['terms'][number]['term'],
) {
  if (!user || !hasPermission(user, 'academic.edit.scores')) return false
  const state = data.terms.find((t) => t.term === term)
  if (isTermLocked(state?.gradesLocked ?? false, state?.override)) return false
  const submission = data.submissions.find((s) => s.classId === classId && s.subjectId === subjectId && s.term === term)
  if (submission?.status === 'approved' || submission?.status === 'submitted') return false
  if (user.role === 'teacher') {
    return data.assignments.some((a) => a.staffId === user.staffId && a.classId === classId && a.subjectId === subjectId)
  }
  return false
}
