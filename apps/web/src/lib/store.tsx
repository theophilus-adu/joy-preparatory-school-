'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { generateMockData } from './mock-data'
import type {
  AppData,
  Assignment,
  AuditEvent,
  AttendanceStatus,
  DisciplineLog,
  Expense,
  FeeItem,
  MarksheetSubmission,
  Payment,
  Remark,
  ReportApproval,
  School,
  Score,
  SessionUser,
  Staff,
  Student,
  Subject,
  SubjectLevel,
  Term,
  WaiverRequest,
} from './types'
import { uid } from './utils'

/**
 * Frontend-only data layer. Everything lives in the browser (localStorage) so the
 * UI works without the API. When the backend is ready, swap these actions for
 * API calls (see lib/api.ts) without touching the pages.
 */

const DATA_KEY = 'joyprep:data:v2'
const SESSION_KEY = 'joyprep:session:v2'

export const DEMO_ACCOUNTS: (SessionUser & { password: string })[] = [
  { name: 'Solomon Odupong Willingtong', email: 'admin@joyprep.edu.gh', password: 'admin123', role: 'proprietor' },
  { name: 'Mr. Kofi Asante', email: 'head@joyprep.edu.gh', password: 'head123', role: 'headteacher', staffId: 'stf-1' },
  { name: 'Ms. Ama Owusu', email: 'teacher@joyprep.edu.gh', password: 'teacher123', role: 'teacher', staffId: 'stf-3' },
  { name: 'Mr. Yaw Boateng', email: 'accounts@joyprep.edu.gh', password: 'accounts123', role: 'accountant', staffId: 'stf-2' },
]

export const ROLE_LABELS: Record<SessionUser['role'], string> = {
  proprietor: 'Proprietor',
  headteacher: 'Headteacher',
  teacher: 'Teacher',
  accountant: 'Accountant',
}

type AuditInput = {
  action: string
  target: string
  detail: string
  tone?: AuditEvent['tone']
  category?: AuditEvent['category']
}

type SubjectInput = {
  name: string
  code: string
  levels: SubjectLevel[]
  description?: string
}

interface Store {
  ready: boolean
  data: AppData
  user: SessionUser | null
  login: (email: string, password: string) => boolean
  logout: () => void
  addStudent: (s: Omit<Student, 'id' | 'studentId'>) => Student
  updateStudent: (id: string, patch: Partial<Student>) => void
  addStaff: (s: Omit<Staff, 'id' | 'staffId'>) => void
  updateStaff: (id: string, patch: Partial<Staff>) => void
  setAttendance: (date: string, marks: Record<string, AttendanceStatus>) => void
  saveScores: (scores: Score[]) => void
  recordPayment: (p: Omit<Payment, 'id'>) => void
  voidReceipt: (paymentId: string, reason: string) => void
  recordExpense: (e: Omit<Expense, 'id'>) => void
  requestWaiver: (w: Omit<WaiverRequest, 'id' | 'status' | 'requestedAt' | 'decidedAt' | 'decidedBy'>) => void
  decideWaiver: (id: string, status: 'approved' | 'rejected') => void
  updateSchool: (patch: Partial<School>) => void
  updateFeeStructure: (classId: string, term: Term, items: FeeItem[]) => void
  addSubject: (subject: SubjectInput) => void
  updateSubject: (id: string, patch: Partial<SubjectInput & { active: boolean }>) => void
  assignClassTeacher: (classId: string, teacherId: string) => void
  assignSubject: (assignment: Omit<Assignment, 'id'>) => void
  setSubjectTeacher: (classId: string, subjectId: string, teacherId: string) => void
  removeAssignment: (id: string) => void
  submitMarksheet: (classId: string, subjectId: string, term: Term) => void
  reviewMarksheet: (id: string, status: 'approved' | 'returned', note?: string) => void
  toggleGradeLock: (term: Term, locked: boolean) => void
  setReportsApproved: (term: Term, approved: boolean) => void
  overrideTermLock: (term: Term, note: string) => void
  saveRemark: (r: Omit<Remark, 'id' | 'updatedAt' | 'updatedBy'>) => void
  addDisciplineLog: (d: Omit<DisciplineLog, 'id' | 'recordedBy'>) => void
  decideReport: (studentId: string, term: Term, status: ReportApproval['status']) => void
  addManagedUser: (u: Omit<AppData['managedUsers'][number], 'id' | 'addedAt' | 'addedBy' | 'status'>) => void
  toggleManagedUser: (id: string) => void
  logAudit: (input: AuditInput) => void
  resetDemoData: () => void
}

const StoreContext = createContext<Store | null>(null)

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or unavailable: keep working in memory
  }
}

/** Merge older browser data with the current shape so new modules always exist. */
function hydrate(stored: AppData | null): AppData {
  const defaults = generateMockData()
  if (!stored) return defaults
  const school = {
    ...defaults.school,
    ...stored.school,
    termDates: { ...defaults.school.termDates, ...(stored.school?.termDates ?? {}) },
  }
  // Keep existing demo sessions in step with the current school details
  // (only replaces the old built-in values, never ones edited in Settings).
  const oldAddresses = [
    'P.O. Box AD 123, Adenta, Accra',
    'P.O. Box AD 123, Mankrong Junction, Eastern Region',
    'P.O. Box AD 123, Mankrong Junction, Central Region',
  ]
  if (oldAddresses.includes(school.address)) school.address = defaults.school.address
  if (school.phone === '030 255 1234') school.phone = defaults.school.phone
  if (school.motto === 'Knowledge, Discipline and Joy') school.motto = defaults.school.motto
  return {
    ...defaults,
    ...stored,
    school,
    subjects: (stored.subjects?.length ? stored.subjects : defaults.subjects).map((subject) => {
      const seeded = defaults.subjects.find((s) => s.id === subject.id)
      return {
        ...subject,
        levels: subject.levels?.length ? subject.levels : seeded?.levels ?? ['Primary', 'JHS'],
        active: subject.active ?? seeded?.active ?? true,
        isDefault: subject.isDefault ?? seeded?.isDefault ?? false,
        description: subject.description ?? seeded?.description,
      }
    }),
    feeStructures: stored.feeStructures ?? defaults.feeStructures,
    expenses: stored.expenses ?? defaults.expenses,
    waivers: stored.waivers ?? defaults.waivers,
    auditLog: stored.auditLog ?? defaults.auditLog,
    assignments: stored.assignments ?? defaults.assignments,
    submissions: stored.submissions ?? defaults.submissions,
    remarks: stored.remarks ?? defaults.remarks,
    discipline: stored.discipline ?? defaults.discipline,
    terms: stored.terms ?? defaults.terms,
    reportApprovals: stored.reportApprovals ?? defaults.reportApprovals,
    managedUsers: stored.managedUsers ?? defaults.managedUsers,
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [data, setData] = useState<AppData>(() => generateMockData())
  const [user, setUser] = useState<SessionUser | null>(null)
  const dataRef = useRef(data)
  const userRef = useRef(user)
  dataRef.current = data
  userRef.current = user

  useEffect(() => {
    const stored = load<AppData>(DATA_KEY)
    if (stored) setData(hydrate(stored))
    const session = load<SessionUser>(SESSION_KEY)
    const acct = session && DEMO_ACCOUNTS.find((a) => a.email === session.email)
    setUser(acct ? { ...session, name: acct.name, role: acct.role, staffId: acct.staffId } : session)
    setReady(true)
  }, [])

  useEffect(() => {
    if (ready) save(DATA_KEY, data)
  }, [data, ready])

  const apply = useCallback((updater: (d: AppData) => AppData, audit?: AuditInput | ((d: AppData) => AuditInput)) => {
    setData((d) => {
      const next = updater(d)
      if (!audit) return next
      const meta = typeof audit === 'function' ? audit(next) : audit
      const event: AuditEvent = {
        id: uid('aud-'),
        at: new Date().toISOString(),
        actor: userRef.current?.name ?? 'System',
        action: meta.action,
        target: meta.target,
        detail: meta.detail,
        tone: meta.tone ?? 'info',
        category: meta.category ?? 'system',
      }
      return { ...next, auditLog: [event, ...next.auditLog] }
    })
  }, [])

  const logAudit = useCallback((input: AuditInput) => apply((d) => d, input), [apply])

  const login = useCallback((email: string, password: string) => {
    const acct = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password)
    if (!acct) return false
    const session: SessionUser = { name: acct.name, email: acct.email, role: acct.role, staffId: acct.staffId }
    setUser(session)
    save(SESSION_KEY, session)
    return true
  }, [])

  const logout = useCallback(() => {
    setUser(null)
    save(SESSION_KEY, null)
  }, [])

  const addStudent = useCallback((s: Omit<Student, 'id' | 'studentId'>) => {
    const year = String(new Date().getFullYear()).slice(2)
    const n = dataRef.current.students.length + 1
    const created: Student = { ...s, id: uid('stu-'), studentId: `JPS${year}${String(n).padStart(4, '0')}` }
    apply((d) => ({ ...d, students: [...d.students, created] }), {
      action: 'Student admitted', target: `${created.firstName} ${created.lastName}`, detail: `Assigned ${created.studentId}.`, category: 'academic',
    })
    return created
  }, [apply])

  const updateStudent = useCallback((id: string, patch: Partial<Student>) => {
    apply((d) => ({ ...d, students: d.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) }), {
      action: 'Student record updated', target: id, detail: 'Profile details changed.', tone: 'warning', category: 'academic',
    })
  }, [apply])

  const addStaff = useCallback((s: Omit<Staff, 'id' | 'staffId'>) => {
    apply((d) => {
      const n = d.staff.length + 1
      return { ...d, staff: [...d.staff, { ...s, id: uid('stf-'), staffId: `JPS-T${String(n).padStart(3, '0')}` }] }
    }, { action: 'Staff member added', target: `${s.firstName} ${s.lastName}`, detail: `${s.position} · ${s.department}`, category: 'academic' })
  }, [apply])

  const updateStaff = useCallback((id: string, patch: Partial<Staff>) => {
    apply((d) => ({ ...d, staff: d.staff.map((s) => (s.id === id ? { ...s, ...patch } : s)) }), {
      action: 'Staff record updated', target: id, detail: 'Staff details changed.', tone: 'warning', category: 'academic',
    })
  }, [apply])

  const setAttendance = useCallback((date: string, marks: Record<string, AttendanceStatus>) => {
    apply((d) => ({ ...d, attendance: { ...d.attendance, [date]: { ...d.attendance[date], ...marks } } }))
  }, [apply])

  const saveScores = useCallback((incoming: Score[]) => {
    apply((d) => {
      const key = (s: Score) => `${s.studentId}|${s.subjectId}|${s.term}`
      const map = new Map(d.scores.map((s) => [key(s), s]))
      for (const s of incoming) map.set(key(s), s)
      return { ...d, scores: Array.from(map.values()) }
    }, { action: 'Scores saved', target: `${incoming.length} marks`, detail: 'Marksheet values updated by the assigned teacher.', tone: 'warning', category: 'academic' })
  }, [apply])

  const recordPayment = useCallback((p: Omit<Payment, 'id'>) => {
    apply((d) => ({ ...d, payments: [...d.payments, { ...p, id: uid('pay-') }] }), (d) => {
      const inv = d.invoices.find((i) => i.id === p.invoiceId)
      return {
        action: 'Payment recorded',
        target: inv?.invoiceNo ?? p.invoiceId,
        detail: `${p.method} receipt for GHS ${p.amount.toFixed(2)}.`,
        category: 'finance',
      }
    })
  }, [apply])

  const voidReceipt = useCallback((paymentId: string, reason: string) => {
    apply((d) => ({
      ...d,
      payments: d.payments.map((p) => (p.id === paymentId ? { ...p, voided: true, voidReason: reason } : p)),
    }), {
      action: 'Receipt void requested',
      target: paymentId,
      detail: `${reason}. Flagged for Proprietor audit review.`,
      tone: 'critical',
      category: 'finance',
    })
  }, [apply])

  const recordExpense = useCallback((e: Omit<Expense, 'id'>) => {
    apply((d) => ({ ...d, expenses: [...d.expenses, { ...e, id: uid('exp-') }] }), {
      action: 'Expense recorded', target: e.reference || e.vendor, detail: `${e.category} · GHS ${e.amount.toFixed(2)}`, category: 'finance',
    })
  }, [apply])

  const requestWaiver = useCallback((w: Omit<WaiverRequest, 'id' | 'status' | 'requestedAt' | 'decidedAt' | 'decidedBy'>) => {
    apply((d) => ({
      ...d,
      waivers: [{ ...w, id: uid('waiver-'), status: 'pending', requestedAt: new Date().toISOString().slice(0, 10) }, ...d.waivers],
    }), { action: 'Waiver requested', target: w.invoiceId, detail: `GHS ${w.amount.toFixed(2)} — ${w.reason}`, tone: 'warning', category: 'finance' })
  }, [apply])

  const decideWaiver = useCallback((id: string, status: 'approved' | 'rejected') => {
    apply((d) => {
      const waiver = d.waivers.find((w) => w.id === id)
      if (!waiver) return d
      return {
        ...d,
        waivers: d.waivers.map((w) => (w.id === id ? {
          ...w, status, decidedBy: userRef.current?.name ?? 'Proprietor', decidedAt: new Date().toISOString().slice(0, 10),
        } : w)),
        invoices: status === 'approved'
          ? d.invoices.map((i) => (i.id === waiver.invoiceId ? { ...i, waiverAmount: i.waiverAmount + waiver.amount } : i))
          : d.invoices,
      }
    }, {
      action: status === 'approved' ? 'Waiver approved' : 'Waiver rejected',
      target: id,
      detail: `Fee concession ${status}.`,
      tone: status === 'approved' ? 'info' : 'warning',
      category: 'finance',
    })
  }, [apply])

  const updateSchool = useCallback((patch: Partial<School>) => {
    apply((d) => ({ ...d, school: { ...d.school, ...patch } }), {
      action: 'School settings updated', target: patch.currentTerm ?? 'Profile', detail: 'Academic or school profile settings changed.', tone: 'warning', category: 'academic',
    })
  }, [apply])

  const updateFeeStructure = useCallback((classId: string, term: Term, items: FeeItem[]) => {
    apply((d) => {
      const amount = items.reduce((sum, i) => sum + i.amount, 0)
      const studentIds = new Set(d.students.filter((s) => s.classId === classId).map((s) => s.id))
      return {
        ...d,
        feeStructures: d.feeStructures.map((f) => (f.classId === classId && f.term === term ? { ...f, items } : f)),
        invoices: d.invoices.map((i) => (studentIds.has(i.studentId) && i.term === term ? { ...i, items, amount } : i)),
      }
    }, { action: 'Fee structure updated', target: `${classId} · ${term}`, detail: 'Class fee components revised.', tone: 'warning', category: 'finance' })
  }, [apply])

  const addSubject = useCallback((input: SubjectInput) => {
    const name = input.name.trim().replace(/\s+/g, ' ')
    const code = input.code.trim().toUpperCase()
    if (!name || !code || !input.levels.length) return
    const duplicate = dataRef.current.subjects.some(
      (s) => s.name.toLowerCase() === name.toLowerCase() || s.code.toUpperCase() === code,
    )
    if (duplicate) return
    apply((d) => ({
      ...d,
      subjects: [
        ...d.subjects,
        {
          id: uid('sub-'),
          name,
          code,
          levels: [...input.levels],
          active: true,
          isDefault: false,
          description: input.description?.trim() || undefined,
        },
      ],
    }), {
      action: 'Subject created',
      target: `${name} (${code})`,
      detail: `Added to ${input.levels.join(' and ')} as a school subject.`,
      category: 'academic',
    })
  }, [apply])

  const updateSubject = useCallback((id: string, patch: Partial<SubjectInput & { active: boolean }>) => {
    const previous = dataRef.current.subjects.find((s) => s.id === id)
    if (!previous) return
    const name = patch.name !== undefined ? patch.name.trim().replace(/\s+/g, ' ') : previous.name
    const code = patch.code !== undefined ? patch.code.trim().toUpperCase() : previous.code
    const levels = patch.levels ?? previous.levels
    if (!name || !code || !levels.length) return
    const duplicate = dataRef.current.subjects.some(
      (s) => s.id !== id && (s.name.toLowerCase() === name.toLowerCase() || s.code.toUpperCase() === code),
    )
    if (duplicate) return
    const active = patch.active ?? previous.active
    const archived = previous.active && !active
    const restored = !previous.active && active
    apply((d) => ({
      ...d,
      subjects: d.subjects.map((s) =>
        s.id === id
          ? {
              ...s,
              name,
              code,
              levels: [...levels],
              active,
              description: patch.description !== undefined ? patch.description.trim() || undefined : s.description,
            }
          : s,
      ),
    }), {
      action: archived ? 'Subject archived' : restored ? 'Subject restored' : 'Subject updated',
      target: `${name} (${code})`,
      detail: archived
        ? 'Removed from the current curriculum. Past scores and allocations are retained.'
        : restored
          ? 'Returned to the active curriculum with its previous scores and allocations.'
          : name !== previous.name
            ? `Renamed from ${previous.name}. Offered in ${levels.join(' and ')}.`
            : `Curriculum details updated for ${levels.join(' and ')}.`,
      tone: archived ? 'warning' : 'info',
      category: 'academic',
    })
  }, [apply])

  const assignClassTeacher = useCallback((classId: string, teacherId: string) => {
    const cls = dataRef.current.classes.find((c) => c.id === classId)
    const teacher = dataRef.current.staff.find((s) => s.id === teacherId)
    apply((d) => ({
      ...d,
      classes: d.classes.map((c) => (c.id === classId ? { ...c, teacherId: teacherId || undefined } : c)),
    }), {
      action: teacherId ? 'Form teacher assigned' : 'Form teacher removed',
      target: cls?.name ?? classId,
      detail: teacherId
        ? `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Teacher'} is now the form teacher.`
        : 'The class has no form teacher.',
      category: 'academic',
    })
  }, [apply])

  const assignSubject = useCallback((assignment: Omit<Assignment, 'id'>) => {
    apply((d) => {
      const exists = d.assignments.find((a) => a.staffId === assignment.staffId && a.classId === assignment.classId && a.subjectId === assignment.subjectId)
      if (exists) return d
      return { ...d, assignments: [...d.assignments, { ...assignment, id: uid('asg-') }] }
    }, { action: 'Subject allocation added', target: assignment.classId, detail: 'Teacher assigned to a subject.', category: 'academic' })
  }, [apply])

  /** One teacher per subject per class: replaces any existing allocation. Pass an empty teacherId to clear. */
  const setSubjectTeacher = useCallback((classId: string, subjectId: string, teacherId: string) => {
    apply((d) => {
      const existing = d.assignments.filter((a) => a.classId === classId && a.subjectId === subjectId)
      if (!teacherId) {
        if (!existing.length) return d
        return { ...d, assignments: d.assignments.filter((a) => !(a.classId === classId && a.subjectId === subjectId)) }
      }
      if (existing.length === 1 && existing[0].staffId === teacherId) return d
      const id = existing.find((a) => a.staffId === teacherId)?.id ?? uid('asg-')
      return {
        ...d,
        assignments: [
          ...d.assignments.filter((a) => !(a.classId === classId && a.subjectId === subjectId)),
          { id, staffId: teacherId, classId, subjectId },
        ],
      }
    }, (next) => {
      const teacher = next.staff.find((s) => s.id === teacherId)
      const cls = next.classes.find((c) => c.id === classId)
      const subject = next.subjects.find((s) => s.id === subjectId)
      return {
        action: teacherId ? 'Subject teacher assigned' : 'Subject teacher cleared',
        target: `${cls?.name ?? classId} · ${subject?.name ?? subjectId}`,
        detail: teacherId
          ? `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Teacher'} allocated to the subject.`
          : 'Subject left without a teacher.',
        category: 'academic',
      }
    })
  }, [apply])

  const removeAssignment = useCallback((id: string) => {
    const a = dataRef.current.assignments.find((x) => x.id === id)
    const cls = dataRef.current.classes.find((c) => c.id === a?.classId)
    const subject = dataRef.current.subjects.find((s) => s.id === a?.subjectId)
    const teacher = dataRef.current.staff.find((s) => s.id === a?.staffId)
    apply((d) => ({ ...d, assignments: d.assignments.filter((x) => x.id !== id) }), {
      action: 'Subject teacher removed',
      target: `${cls?.name ?? 'Class'} · ${subject?.name ?? 'Subject'}`,
      detail: teacher ? `${teacher.firstName} ${teacher.lastName} removed from the subject.` : 'Allocation removed.',
      tone: 'warning',
      category: 'academic',
    })
  }, [apply])

  const submitMarksheet = useCallback((classId: string, subjectId: string, term: Term) => {
    apply((d) => {
      const existing = d.submissions.find((s) => s.classId === classId && s.subjectId === subjectId && s.term === term)
      const submission: MarksheetSubmission = existing
        ? { ...existing, status: 'submitted', submittedAt: new Date().toISOString().slice(0, 10), note: undefined, reviewedAt: undefined, reviewedBy: undefined }
        : { id: uid('sub-'), classId, subjectId, term, staffId: userRef.current?.staffId ?? '', status: 'submitted', submittedAt: new Date().toISOString().slice(0, 10) }
      return {
        ...d,
        submissions: existing ? d.submissions.map((s) => (s.id === existing.id ? submission : s)) : [...d.submissions, submission],
      }
    }, { action: 'Marksheet submitted', target: `${classId} · ${subjectId} · ${term}`, detail: 'Sent to the Headteacher for review.', category: 'academic' })
  }, [apply])

  const reviewMarksheet = useCallback((id: string, status: 'approved' | 'returned', note?: string) => {
    apply((d) => ({
      ...d,
      submissions: d.submissions.map((s) => (s.id === id ? {
        ...s, status, note, reviewedAt: new Date().toISOString().slice(0, 10), reviewedBy: userRef.current?.name ?? 'Headteacher',
      } : s)),
    }), {
      action: status === 'approved' ? 'Marksheet approved' : 'Marksheet sent back',
      target: id,
      detail: note ?? (status === 'approved' ? 'Approved for report generation.' : 'Returned to the teacher with feedback.'),
      tone: status === 'approved' ? 'info' : 'warning',
      category: 'academic',
    })
  }, [apply])

  const toggleGradeLock = useCallback((term: Term, locked: boolean) => {
    apply((d) => ({
      ...d,
      terms: d.terms.map((t) => (t.term === term ? { ...t, gradesLocked: locked, override: locked ? undefined : t.override } : t)),
    }), {
      action: locked ? 'Grade entries locked' : 'Grade entries reopened',
      target: term,
      detail: locked ? 'Post-approval mark changes blocked.' : 'Mark editing reopened by the Headteacher.',
      tone: locked ? 'warning' : 'critical',
      category: 'academic',
    })
  }, [apply])

  const setReportsApproved = useCallback((term: Term, approved: boolean) => {
    apply((d) => ({
      ...d,
      terms: d.terms.map((t) => (t.term === term ? { ...t, reportsApproved: approved } : t)),
    }), {
      action: approved ? 'Reports published' : 'Reports unpublished',
      target: term,
      detail: approved ? 'Term reports marked as approved for printing.' : 'Term reports returned to draft state.',
      tone: approved ? 'info' : 'warning',
      category: 'academic',
    })
  }, [apply])

  const overrideTermLock = useCallback((term: Term, note: string) => {
    apply((d) => ({
      ...d,
      terms: d.terms.map((t) => (t.term === term ? {
        ...t, gradesLocked: false, reportsApproved: false, override: { by: userRef.current?.name ?? 'Proprietor', at: new Date().toISOString(), note },
      } : t)),
    }), {
      action: 'Term lock override', target: term, detail: note, tone: 'critical', category: 'security',
    })
  }, [apply])

  const saveRemark = useCallback((r: Omit<Remark, 'id' | 'updatedAt' | 'updatedBy'>) => {
    apply((d) => {
      const existing = d.remarks.find((x) => x.studentId === r.studentId && x.term === r.term)
      const remark: Remark = { ...r, id: existing?.id ?? uid('rem-'), updatedBy: userRef.current?.name ?? 'Teacher', updatedAt: new Date().toISOString().slice(0, 10) }
      return { ...d, remarks: existing ? d.remarks.map((x) => (x.id === existing.id ? remark : x)) : [...d.remarks, remark] }
    }, { action: 'Terminal remark saved', target: r.studentId, detail: 'Form teacher remarks updated.', category: 'academic' })
  }, [apply])

  const addDisciplineLog = useCallback((d0: Omit<DisciplineLog, 'id' | 'recordedBy'>) => {
    apply((d) => ({ ...d, discipline: [{ ...d0, id: uid('dis-'), recordedBy: userRef.current?.name ?? 'Headteacher' }, ...d.discipline] }), {
      action: 'Discipline log added', target: d0.studentId, detail: d0.incident, tone: 'warning', category: 'academic',
    })
  }, [apply])

  const decideReport = useCallback((studentId: string, term: Term, status: ReportApproval['status']) => {
    apply((d) => {
      const existing = d.reportApprovals.find((r) => r.studentId === studentId && r.term === term)
      const approval: ReportApproval = {
        id: existing?.id ?? uid('rap-'), studentId, term, status,
        by: userRef.current?.name ?? 'Headteacher', at: new Date().toISOString().slice(0, 10),
      }
      return {
        ...d,
        reportApprovals: existing ? d.reportApprovals.map((r) => (r.id === existing.id ? approval : r)) : [...d.reportApprovals, approval],
      }
    }, {
      action: status === 'approved' ? 'Report card approved' : 'Report card returned',
      target: studentId, detail: `Terminal report ${status} for ${term}.`, tone: status === 'approved' ? 'info' : 'warning', category: 'academic',
    })
  }, [apply])

  const addManagedUser = useCallback((u: Omit<AppData['managedUsers'][number], 'id' | 'addedAt' | 'addedBy' | 'status'>) => {
    apply((d) => ({
      ...d,
      managedUsers: [...d.managedUsers, { ...u, id: uid('mu-'), status: 'active', addedAt: new Date().toISOString().slice(0, 10), addedBy: userRef.current?.name ?? 'Proprietor' }],
    }), { action: 'Administrative account created', target: u.email, detail: `${u.role} account added.`, tone: 'warning', category: 'security' })
  }, [apply])

  const toggleManagedUser = useCallback((id: string) => {
    apply((d) => ({
      ...d,
      managedUsers: d.managedUsers.map((u) => (u.id === id ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' } : u)),
    }), { action: 'Administrative account status changed', target: id, detail: 'Account suspended or reactivated.', tone: 'critical', category: 'security' })
  }, [apply])

  const resetDemoData = useCallback(() => {
    apply(() => generateMockData(), { action: 'Demo data reset', target: 'Portal data', detail: 'All local records replaced with fresh sample data.', tone: 'critical', category: 'system' })
  }, [apply])

  const value = useMemo<Store>(
    () => ({
      ready, data, user, login, logout, addStudent, updateStudent, addStaff, updateStaff,
      setAttendance, saveScores, recordPayment, voidReceipt, recordExpense, requestWaiver, decideWaiver,
      updateSchool, updateFeeStructure, addSubject, updateSubject, assignClassTeacher, assignSubject, setSubjectTeacher,
      removeAssignment, submitMarksheet, reviewMarksheet, toggleGradeLock, setReportsApproved, overrideTermLock,
      saveRemark, addDisciplineLog, decideReport, addManagedUser, toggleManagedUser, logAudit, resetDemoData,
    }),
    [ready, data, user, login, logout, addStudent, updateStudent, addStaff, updateStaff, setAttendance, saveScores,
      recordPayment, voidReceipt, recordExpense, requestWaiver, decideWaiver, updateSchool, updateFeeStructure,
      addSubject, updateSubject, assignClassTeacher, assignSubject, setSubjectTeacher, removeAssignment, submitMarksheet,
      reviewMarksheet, toggleGradeLock, setReportsApproved, overrideTermLock, saveRemark, addDisciplineLog, decideReport,
      addManagedUser, toggleManagedUser, logAudit, resetDemoData],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}
