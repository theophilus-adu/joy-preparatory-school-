'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import apiClient, {
  errorMessage,
  isNetworkError,
  refreshSession,
  setAccessToken,
  setSessionLostHandler,
  type SessionResponse,
} from './api'
import type {
  AppData,
  Assignment,
  AttendanceStatus,
  DisciplineLog,
  Expense,
  FeeItem,
  MarksheetSubmission,
  Payment,
  Remark,
  ReportApproval,
  School,
  FamilyUser,
  Score,
  SessionUser,
  Staff,
  Student,
  Subject,
  SubjectLevel,
  Term,
  TermDates,
  TermState,
  WaiverRequest,
} from './types'

const OUTBOX_KEY = 'joyprep:outbox:v1'
const POLL_MS = 60_000

export const ROLE_LABELS: Record<SessionUser['role'], string> = {
  proprietor: 'Proprietor',
  headteacher: 'Headteacher',
  teacher: 'Teacher',
  accountant: 'Accountant',
}

const NO_DATES: TermDates = { start: '', end: '', examStart: '', examEnd: '', holidays: [] }

const EMPTY_DATA: AppData = {
  school: {
    name: 'Joy Preparatory School',
    motto: '',
    address: '',
    phone: '',
    email: '',
    academicYear: '',
    currentTerm: 'Term 1',
    assessmentWeight: 30,
    termDates: { 'Term 1': NO_DATES, 'Term 2': NO_DATES, 'Term 3': NO_DATES },
    payrollBudget: 0,
  },
  classes: [],
  students: [],
  staff: [],
  subjects: [],
  attendance: {},
  scores: [],
  feeStructures: [],
  invoices: [],
  payments: [],
  expenses: [],
  waivers: [],
  auditLog: [],
  assignments: [],
  submissions: [],
  remarks: [],
  discipline: [],
  terms: [],
  reportApprovals: [],
  managedUsers: [],
}

type SubjectInput = {
  name: string
  code: string
  levels: SubjectLevel[]
  description?: string
}

export interface Notice {
  id: number
  text: string
  tone: 'error' | 'info'
}

export interface Credential {
  title: string
  identifier: string
  password: string
  identifierLabel?: string
}

export interface PaymentResult {
  payment: Payment
  balance: number
  receiptNo: string | null
}

type OutboxOp =
  | { id: string; kind: 'scores'; scores: Score[]; queuedAt: string }
  | { id: string; kind: 'attendance'; date: string; marks: Record<string, AttendanceStatus>; queuedAt: string }

interface LoginResult {
  ok: boolean
  message?: string
}

interface Store {
  ready: boolean
  dataReady: boolean
  setupNeeded: boolean
  data: AppData
  user: SessionUser | null
  family: FamilyUser | null
  mustChangePassword: boolean
  online: boolean
  pending: number
  notice: Notice | null
  credential: Credential | null
  dismissNotice: () => void
  dismissCredential: () => void
  notify: (text: string, tone?: Notice['tone']) => void
  login: (email: string, password: string) => Promise<LoginResult>
  changePassword: (current: string, next: string) => Promise<LoginResult>
  logout: () => void
  refresh: () => Promise<void>
  syncNow: () => Promise<void>
  addStudent: (s: Omit<Student, 'id' | 'studentId'>) => Promise<Student | null>
  resetGuardianLogin: (studentId: string, pupilName: string) => Promise<boolean>
  updateStudent: (id: string, patch: Partial<Student>) => Promise<boolean>
  addStaff: (s: Omit<Staff, 'id' | 'staffId'>) => Promise<boolean>
  updateStaff: (id: string, patch: Partial<Staff>) => Promise<boolean>
  setAttendance: (date: string, marks: Record<string, AttendanceStatus>) => Promise<boolean>
  saveScores: (scores: Score[]) => Promise<boolean>
  recordPayment: (p: Omit<Payment, 'id'>) => Promise<PaymentResult | null>
  voidReceipt: (paymentId: string, reason: string) => Promise<boolean>
  recordExpense: (e: Omit<Expense, 'id'>) => Promise<boolean>
  requestWaiver: (w: Omit<WaiverRequest, 'id' | 'status' | 'requestedAt' | 'decidedAt' | 'decidedBy'>) => Promise<boolean>
  decideWaiver: (id: string, status: 'approved' | 'rejected') => Promise<boolean>
  updateSchool: (patch: Partial<School>) => Promise<boolean>
  updateFeeStructure: (classId: string, term: Term, items: FeeItem[]) => Promise<boolean>
  addSubject: (subject: SubjectInput) => Promise<boolean>
  updateSubject: (id: string, patch: Partial<SubjectInput & { active: boolean }>) => Promise<boolean>
  assignClassTeacher: (classId: string, teacherId: string) => Promise<boolean>
  setSubjectTeacher: (classId: string, subjectId: string, teacherId: string) => Promise<boolean>
  removeAssignment: (id: string) => Promise<boolean>
  submitMarksheet: (classId: string, subjectId: string, term: Term) => Promise<boolean>
  reviewMarksheet: (id: string, status: 'approved' | 'returned', note?: string) => Promise<boolean>
  toggleGradeLock: (term: Term, locked: boolean) => Promise<boolean>
  setReportsApproved: (term: Term, approved: boolean) => Promise<boolean>
  overrideTermLock: (term: Term, note: string) => Promise<boolean>
  saveRemark: (r: Omit<Remark, 'id' | 'updatedAt' | 'updatedBy'>) => Promise<boolean>
  addDisciplineLog: (d: Omit<DisciplineLog, 'id' | 'recordedBy'>) => Promise<boolean>
  decideReport: (studentId: string, term: Term, status: ReportApproval['status']) => Promise<boolean>
  addManagedUser: (u: Omit<AppData['managedUsers'][number], 'id' | 'addedAt' | 'addedBy' | 'status'>) => Promise<boolean>
  toggleManagedUser: (id: string) => Promise<boolean>
}

const StoreContext = createContext<Store | null>(null)

function readOutbox(): OutboxOp[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    return raw ? (JSON.parse(raw) as OutboxOp[]) : []
  } catch {
    return []
  }
}

function writeOutbox(items: OutboxOp[]) {
  try {
    if (items.length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(items))
    else localStorage.removeItem(OUTBOX_KEY)
  } catch {
    // storage unavailable: queued work stays in memory only
  }
}

const scoreKey = (s: Pick<Score, 'studentId' | 'subjectId' | 'term'>) => `${s.studentId}|${s.subjectId}|${s.term}`

function mergeScores(existing: Score[], incoming: Score[]) {
  const map = new Map(existing.map((s) => [scoreKey(s), s]))
  for (const s of incoming) map.set(scoreKey(s), s)
  return Array.from(map.values())
}

function mergeAttendance(book: AppData['attendance'], date: string, marks: Record<string, AttendanceStatus>) {
  return { ...book, [date]: { ...book[date], ...marks } }
}

const IDLE_MS = 30 * 60 * 1000
const SIGNED_OUT_KEY = 'joyprep:signed-out'

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [dataReady, setDataReady] = useState(false)
  const [setupNeeded, setSetupNeeded] = useState(false)
  const [data, setData] = useState<AppData>(EMPTY_DATA)
  const [user, setUser] = useState<SessionUser | null>(null)
  const [family, setFamily] = useState<FamilyUser | null>(null)
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [online, setOnline] = useState(true)
  const [pending, setPending] = useState(0)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [credential, setCredential] = useState<Credential | null>(null)
  const userRef = useRef(user)
  const lastPayload = useRef('')
  const loading = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const flushing = useRef(false)
  const noticeId = useRef(0)
  userRef.current = user

  const notify = useCallback((text: string, tone: Notice['tone'] = 'error') => {
    noticeId.current += 1
    setNotice({ id: noticeId.current, text, tone })
  }, [])

  const clearSession = useCallback(() => {
    setAccessToken(null)
    setUser(null)
    setFamily(null)
    setMustChangePassword(false)
    setDataReady(false)
    setSetupNeeded(false)
    setData(EMPTY_DATA)
    lastPayload.current = ''
    writeOutbox([])
    setPending(0)
  }, [])

  const load = useCallback(async () => {
    let response
    try {
      response = await apiClient.get<AppData>('/api/bootstrap')
    } catch (error) {
      const code = (error as { response?: { data?: { error?: { code?: string } } } }).response?.data?.error?.code
      if (code === 'no_current_year') {
        setSetupNeeded(true)
        setOnline(true)
        return
      }
      throw error
    }
    setSetupNeeded(false)
    const raw = JSON.stringify(response.data)
    if (raw !== lastPayload.current) {
      lastPayload.current = raw
      setData(response.data)
    }
    setOnline(true)
    setDataReady(true)
  }, [])

  const refresh = useCallback(async () => {
    if (loading.current) {
      queued.current = true
      return loading.current
    }
    loading.current = (async () => {
      try {
        do {
          queued.current = false
          await load()
        } while (queued.current)
      } catch (error) {
        if (isNetworkError(error)) setOnline(false)
      } finally {
        loading.current = null
      }
    })()
    return loading.current
  }, [load])

  const startSession = useCallback(
    async (session: SessionResponse) => {
      setAccessToken(session.access_token)
      setMustChangePassword(session.mustChangePassword)
      if (session.user.role === 'parent' || session.user.role === 'student') {
        setUser(null)
        setFamily(session.user as FamilyUser)
        return
      }
      setFamily(null)
      setUser(session.user as SessionUser)
      if (!session.mustChangePassword) {
        try {
          await load()
        } catch (error) {
          if (isNetworkError(error)) setOnline(false)
        }
      }
    },
    [load],
  )

  useEffect(() => {
    setSessionLostHandler(() => {
      clearSession()
      notify('Your session has ended. Please sign in again.', 'info')
    })
    let cancelled = false
    ;(async () => {
      const session = await refreshSession()
      if (cancelled) return
      if (session) await startSession(session)
      setReady(true)
    })()
    setPending(readOutbox().length)
    return () => {
      cancelled = true
      setSessionLostHandler(null)
    }
  }, [clearSession, notify, startSession])

  const flushOutbox = useCallback(async () => {
    if (flushing.current) return
    const items = readOutbox()
    if (!items.length || !userRef.current) return
    flushing.current = true
    let remaining = items
    try {
      for (const op of items) {
        try {
          if (op.kind === 'scores') await apiClient.put('/api/scores', op.scores)
          else await apiClient.put(`/api/attendance/${op.date}`, { marks: op.marks })
        } catch (error) {
          if (isNetworkError(error)) {
            setOnline(false)
            break
          }
          notify(`A change saved offline was rejected: ${errorMessage(error)}`)
        }
        remaining = remaining.filter((x) => x.id !== op.id)
        writeOutbox(remaining)
        setPending(remaining.length)
      }
      if (remaining.length === 0) {
        setOnline(true)
        await load()
        if (items.length) notify(`Synced ${items.length} change${items.length === 1 ? '' : 's'} saved offline.`, 'info')
      }
    } finally {
      flushing.current = false
    }
  }, [load, notify])

  useEffect(() => {
    if (!user || mustChangePassword) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (readOutbox().length) void flushOutbox()
      else void refresh()
    }
    const timer = window.setInterval(tick, POLL_MS)
    const onOnline = () => void flushOutbox().then(() => refresh())
    const onOffline = () => setOnline(false)
    const onVisible = () => document.visibilityState === 'visible' && tick()
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user, mustChangePassword, flushOutbox, refresh])

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      try {
        const response = await apiClient.post<SessionResponse>('/api/auth/login', { email, password })
        await startSession(response.data)
        return { ok: true }
      } catch (error) {
        if (isNetworkError(error)) return { ok: false, message: errorMessage(error) }
        const status = (error as { response?: { status?: number } }).response?.status
        if (status === 401) {
          return {
            ok: false,
            message: 'That email and password don’t match a school account. Check for typing mistakes, or ask the Proprietor to reset your password.',
          }
        }
        return { ok: false, message: errorMessage(error) }
      }
    },
    [startSession],
  )

  const changePassword = useCallback(
    async (current: string, next: string): Promise<LoginResult> => {
      try {
        const response = await apiClient.post<SessionResponse>('/api/auth/change-password', {
          currentPassword: current,
          newPassword: next,
        })
        await startSession(response.data)
        return { ok: true }
      } catch (error) {
        return { ok: false, message: errorMessage(error) }
      }
    },
    [startSession],
  )

  const logout = useCallback(() => {
    void apiClient.post('/api/auth/logout').catch(() => undefined)
    clearSession()
    try {
      localStorage.setItem(SIGNED_OUT_KEY, String(Date.now()))
    } catch {}
  }, [clearSession])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SIGNED_OUT_KEY && event.newValue) clearSession()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [clearSession])

  useEffect(() => {
    if ((!user && !family) || mustChangePassword) return
    let last = Date.now()
    const bump = () => {
      last = Date.now()
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((name) => window.addEventListener(name, bump, { passive: true }))
    const timer = window.setInterval(async () => {
      if (Date.now() - last < IDLE_MS) return
      if (readOutbox().length) {
        await flushOutbox()
        if (readOutbox().length) return
      }
      logout()
      notify('You were signed out after 30 minutes of inactivity.', 'info')
    }, 30000)
    return () => {
      events.forEach((name) => window.removeEventListener(name, bump))
      window.clearInterval(timer)
    }
  }, [user, family, mustChangePassword, flushOutbox, logout, notify])

  const attempt = useCallback(
    async <T,>(call: () => Promise<T>): Promise<T | null> => {
      try {
        return await call()
      } catch (error) {
        if (isNetworkError(error)) setOnline(false)
        notify(errorMessage(error))
        return null
      }
    },
    [notify],
  )

  const showCredential = useCallback((title: string, identifier: string, password?: string, identifierLabel?: string) => {
    if (password) setCredential({ title, identifier, password, identifierLabel })
  }, [])

  const addStudent = useCallback(
    async (s: Omit<Student, 'id' | 'studentId'>) => {
      const res = await attempt(() =>
        apiClient.post<Student & { guardianLogin: { phone: string; temporaryPassword: string | null } | null }>('/api/students', s),
      )
      if (!res) return null
      const { guardianLogin, ...student } = res.data
      if (guardianLogin?.temporaryPassword) {
        showCredential(`Guardian sign-in for ${student.firstName} ${student.lastName}`, guardianLogin.phone, guardianLogin.temporaryPassword, 'Phone number')
      } else if (guardianLogin) {
        notify(`${guardianLogin.phone} already has a parent login, so no new password was made. Open the pupil's page to reset it.`, 'info')
      }
      await refresh()
      return student
    },
    [attempt, refresh, showCredential, notify],
  )

  const resetGuardianLogin = useCallback(
    async (studentId: string, pupilName: string) => {
      const res = await attempt(() =>
        apiClient.post<{ phone: string; temporaryPassword: string }>(`/api/students/${studentId}/guardian-login/reset`),
      )
      if (!res) return false
      showCredential(`New guardian sign-in for ${pupilName}`, res.data.phone, res.data.temporaryPassword, 'Phone number')
      return true
    },
    [attempt, showCredential],
  )

  const updateStudent = useCallback(
    async (id: string, patch: Partial<Student>) => {
      const { id: _id, studentId: _sid, ...body } = patch
      const res = await attempt(() => apiClient.patch<Student>(`/api/students/${id}`, body))
      if (!res) return false
      setData((d) => ({ ...d, students: d.students.map((x) => (x.id === id ? res.data : x)) }))
      return true
    },
    [attempt],
  )

  const addStaff = useCallback(
    async (s: Omit<Staff, 'id' | 'staffId'>) => {
      const res = await attempt(() => apiClient.post<Staff & { temporaryPassword: string }>('/api/staff', s))
      if (!res) return false
      const { temporaryPassword, ...member } = res.data
      setData((d) => ({ ...d, staff: [...d.staff, member] }))
      showCredential(`Sign-in details for ${member.firstName} ${member.lastName}`, member.email, temporaryPassword)
      void refresh()
      return true
    },
    [attempt, refresh, showCredential],
  )

  const updateStaff = useCallback(
    async (id: string, patch: Partial<Staff>) => {
      const { id: _id, staffId: _sid, ...body } = patch
      const res = await attempt(() => apiClient.patch<Staff>(`/api/staff/${id}`, body))
      if (!res) return false
      setData((d) => ({ ...d, staff: d.staff.map((x) => (x.id === id ? res.data : x)) }))
      void refresh()
      return true
    },
    [attempt, refresh],
  )

  const setAttendance = useCallback(
    async (date: string, marks: Record<string, AttendanceStatus>) => {
      try {
        await apiClient.put(`/api/attendance/${date}`, { marks })
      } catch (error) {
        if (!isNetworkError(error)) {
          notify(errorMessage(error))
          return false
        }
        const op: OutboxOp = { id: crypto.randomUUID(), kind: 'attendance', date, marks, queuedAt: new Date().toISOString() }
        const next = [...readOutbox(), op]
        writeOutbox(next)
        setPending(next.length)
        setOnline(false)
        notify('You are offline. The register is saved on this device and will sync when you are back online.', 'info')
      }
      setData((d) => ({ ...d, attendance: mergeAttendance(d.attendance, date, marks) }))
      lastPayload.current = ''
      return true
    },
    [notify],
  )

  const saveScores = useCallback(
    async (incoming: Score[]) => {
      try {
        await apiClient.put('/api/scores', incoming)
      } catch (error) {
        if (!isNetworkError(error)) {
          notify(errorMessage(error))
          return false
        }
        const op: OutboxOp = { id: crypto.randomUUID(), kind: 'scores', scores: incoming, queuedAt: new Date().toISOString() }
        const next = [...readOutbox(), op]
        writeOutbox(next)
        setPending(next.length)
        setOnline(false)
        notify('You are offline. Marks are saved on this device and will sync when you are back online.', 'info')
      }
      setData((d) => ({ ...d, scores: mergeScores(d.scores, incoming) }))
      lastPayload.current = ''
      return true
    },
    [notify],
  )

  const recordPayment = useCallback(
    async (p: Omit<Payment, 'id'>): Promise<PaymentResult | null> => {
      const res = await attempt(() =>
        apiClient.post<PaymentResult>('/api/payments', {
          invoiceId: p.invoiceId,
          amount: p.amount,
          method: p.method,
          reference: p.reference,
          date: p.date,
        }),
      )
      if (!res) return null
      setData((d) => ({ ...d, payments: [...d.payments.filter((x) => x.id !== res.data.payment.id), res.data.payment] }))
      return res.data
    },
    [attempt],
  )

  const voidReceipt = useCallback(
    async (paymentId: string, reason: string) => {
      const res = await attempt(() => apiClient.post<Payment>(`/api/payments/${paymentId}/void`, { reason }))
      if (!res) return false
      setData((d) => ({
        ...d,
        payments: d.payments.map((x) => (x.id === paymentId ? { ...x, voided: true, voidReason: reason } : x)),
      }))
      return true
    },
    [attempt],
  )

  const recordExpense = useCallback(
    async (e: Omit<Expense, 'id'>) => {
      const res = await attempt(() =>
        apiClient.post<Expense>('/api/expenses', {
          date: e.date,
          category: e.category,
          vendor: e.vendor,
          description: e.description,
          amount: e.amount,
          reference: e.reference,
        }),
      )
      if (!res) return false
      setData((d) => ({ ...d, expenses: [res.data, ...d.expenses] }))
      return true
    },
    [attempt],
  )

  const requestWaiver = useCallback(
    async (w: Omit<WaiverRequest, 'id' | 'status' | 'requestedAt' | 'decidedAt' | 'decidedBy'>) => {
      const res = await attempt(() =>
        apiClient.post<WaiverRequest>('/api/waivers', {
          studentId: w.studentId,
          invoiceId: w.invoiceId,
          amount: w.amount,
          reason: w.reason,
        }),
      )
      if (!res) return false
      setData((d) => ({ ...d, waivers: [res.data, ...d.waivers] }))
      return true
    },
    [attempt],
  )

  const decideWaiver = useCallback(
    async (id: string, status: 'approved' | 'rejected') => {
      const res = await attempt(() => apiClient.post<WaiverRequest>(`/api/waivers/${id}/decision`, { status }))
      if (!res) return false
      await refresh()
      return true
    },
    [attempt, refresh],
  )

  const updateSchool = useCallback(
    async (patch: Partial<School>) => {
      const res = await attempt(() => apiClient.patch<School>('/api/school', patch))
      if (!res) return false
      setData((d) => ({ ...d, school: res.data }))
      void refresh()
      return true
    },
    [attempt, refresh],
  )

  const updateFeeStructure = useCallback(
    async (classId: string, term: Term, items: FeeItem[]) => {
      const res = await attempt(() =>
        apiClient.put(`/api/fee-structures/${classId}/${encodeURIComponent(term)}`, {
          items: items.map((i) => ({ id: i.id, label: i.label, amount: i.amount })),
        }),
      )
      if (!res) return false
      await refresh()
      return true
    },
    [attempt, refresh],
  )

  const addSubject = useCallback(
    async (subject: SubjectInput) => {
      const res = await attempt(() => apiClient.post<Subject>('/api/subjects', subject))
      if (!res) return false
      setData((d) => ({ ...d, subjects: [...d.subjects, res.data] }))
      void refresh()
      return true
    },
    [attempt, refresh],
  )

  const updateSubject = useCallback(
    async (id: string, patch: Partial<SubjectInput & { active: boolean }>) => {
      const res = await attempt(() => apiClient.patch<Subject>(`/api/subjects/${id}`, patch))
      if (!res) return false
      setData((d) => ({ ...d, subjects: d.subjects.map((x) => (x.id === id ? res.data : x)) }))
      void refresh()
      return true
    },
    [attempt, refresh],
  )

  const assignClassTeacher = useCallback(
    async (classId: string, teacherId: string) => {
      const res = await attempt(() =>
        apiClient.put(`/api/classes/${classId}/form-teacher`, { teacherId: teacherId || null }),
      )
      if (!res) return false
      await refresh()
      return true
    },
    [attempt, refresh],
  )

  const setSubjectTeacher = useCallback(
    async (classId: string, subjectId: string, teacherId: string) => {
      const res = await attempt(() =>
        apiClient.put<Assignment | { cleared: true }>('/api/assignments', {
          classId,
          subjectId,
          staffId: teacherId || null,
        }),
      )
      if (!res) return false
      await refresh()
      return true
    },
    [attempt, refresh],
  )

  const removeAssignment = useCallback(
    async (id: string) => {
      const res = await attempt(() => apiClient.delete(`/api/assignments/${id}`))
      if (!res) return false
      await refresh()
      return true
    },
    [attempt, refresh],
  )

  const submitMarksheet = useCallback(
    async (classId: string, subjectId: string, term: Term) => {
      const res = await attempt(() => apiClient.post<MarksheetSubmission>('/api/submissions', { classId, subjectId, term }))
      if (!res) return false
      setData((d) => ({
        ...d,
        submissions: [...d.submissions.filter((s) => s.id !== res.data.id), res.data],
      }))
      return true
    },
    [attempt],
  )

  const reviewMarksheet = useCallback(
    async (id: string, status: 'approved' | 'returned', note?: string) => {
      const res = await attempt(() => apiClient.post<MarksheetSubmission>(`/api/submissions/${id}/review`, { status, note }))
      if (!res) return false
      setData((d) => ({ ...d, submissions: d.submissions.map((s) => (s.id === id ? res.data : s)) }))
      return true
    },
    [attempt],
  )

  const setTerms = useCallback((terms: TermState[]) => setData((d) => ({ ...d, terms })), [])

  const toggleGradeLock = useCallback(
    async (term: Term, locked: boolean) => {
      const res = await attempt(() => apiClient.put<TermState[]>(`/api/terms/${encodeURIComponent(term)}/lock`, { locked }))
      if (!res) return false
      setTerms(res.data)
      return true
    },
    [attempt, setTerms],
  )

  const setReportsApproved = useCallback(
    async (term: Term, approved: boolean) => {
      const res = await attempt(() => apiClient.put<TermState[]>(`/api/terms/${encodeURIComponent(term)}/reports`, { approved }))
      if (!res) return false
      setTerms(res.data)
      return true
    },
    [attempt, setTerms],
  )

  const overrideTermLock = useCallback(
    async (term: Term, note: string) => {
      const res = await attempt(() => apiClient.post<TermState[]>(`/api/terms/${encodeURIComponent(term)}/override`, { note }))
      if (!res) return false
      setTerms(res.data)
      void refresh()
      return true
    },
    [attempt, refresh, setTerms],
  )

  const saveRemark = useCallback(
    async (r: Omit<Remark, 'id' | 'updatedAt' | 'updatedBy'>) => {
      const res = await attempt(() => apiClient.put<Remark>('/api/remarks', r))
      if (!res) return false
      setData((d) => ({
        ...d,
        remarks: [...d.remarks.filter((x) => !(x.studentId === r.studentId && x.term === r.term)), res.data],
      }))
      return true
    },
    [attempt],
  )

  const addDisciplineLog = useCallback(
    async (entry: Omit<DisciplineLog, 'id' | 'recordedBy'>) => {
      const res = await attempt(() => apiClient.post<DisciplineLog>('/api/discipline', entry))
      if (!res) return false
      setData((d) => ({ ...d, discipline: [res.data, ...d.discipline] }))
      return true
    },
    [attempt],
  )

  const decideReport = useCallback(
    async (studentId: string, term: Term, status: ReportApproval['status']) => {
      const res = await attempt(() => apiClient.put<ReportApproval>('/api/report-approvals', { studentId, term, status }))
      if (!res) return false
      setData((d) => ({
        ...d,
        reportApprovals: [...d.reportApprovals.filter((x) => !(x.studentId === studentId && x.term === term)), res.data],
      }))
      return true
    },
    [attempt],
  )

  const addManagedUser = useCallback(
    async (u: Omit<AppData['managedUsers'][number], 'id' | 'addedAt' | 'addedBy' | 'status'>) => {
      const res = await attempt(() =>
        apiClient.post<AppData['managedUsers'][number] & { temporaryPassword: string }>('/api/accounts', {
          name: u.name,
          email: u.email,
          role: u.role,
        }),
      )
      if (!res) return false
      const { temporaryPassword, ...account } = res.data
      setData((d) => ({ ...d, managedUsers: [...d.managedUsers, account] }))
      showCredential(`Sign-in details for ${account.name}`, account.email, temporaryPassword)
      void refresh()
      return true
    },
    [attempt, refresh, showCredential],
  )

  const toggleManagedUser = useCallback(
    async (id: string) => {
      const current = data.managedUsers.find((u) => u.id === id)
      if (!current) return false
      const status = current.status === 'active' ? 'suspended' : 'active'
      const res = await attempt(() =>
        apiClient.patch<AppData['managedUsers'][number]>(`/api/accounts/${id}`, { status }),
      )
      if (!res) return false
      setData((d) => ({ ...d, managedUsers: d.managedUsers.map((u) => (u.id === id ? res.data : u)) }))
      void refresh()
      return true
    },
    [attempt, data.managedUsers, refresh],
  )

  const dismissNotice = useCallback(() => setNotice(null), [])
  const dismissCredential = useCallback(() => setCredential(null), [])
  const syncNow = useCallback(async () => {
    await flushOutbox()
    await refresh()
  }, [flushOutbox, refresh])

  const value = useMemo<Store>(
    () => ({
      ready, dataReady, setupNeeded, data, user, family, mustChangePassword, online, pending, notice, credential,
      dismissNotice, dismissCredential, notify, login, changePassword, logout, refresh, syncNow,
      addStudent, resetGuardianLogin, updateStudent, addStaff, updateStaff, setAttendance, saveScores, recordPayment,
      voidReceipt, recordExpense, requestWaiver, decideWaiver, updateSchool, updateFeeStructure,
      addSubject, updateSubject, assignClassTeacher, setSubjectTeacher, removeAssignment,
      submitMarksheet, reviewMarksheet, toggleGradeLock, setReportsApproved, overrideTermLock,
      saveRemark, addDisciplineLog, decideReport, addManagedUser, toggleManagedUser,
    }),
    [
      ready, dataReady, setupNeeded, data, user, family, mustChangePassword, online, pending, notice, credential,
      dismissNotice, dismissCredential, notify, login, changePassword, logout, refresh, syncNow,
      addStudent, resetGuardianLogin, updateStudent, addStaff, updateStaff, setAttendance, saveScores, recordPayment,
      voidReceipt, recordExpense, requestWaiver, decideWaiver, updateSchool, updateFeeStructure,
      addSubject, updateSubject, assignClassTeacher, setSubjectTeacher, removeAssignment,
      submitMarksheet, reviewMarksheet, toggleGradeLock, setReportsApproved, overrideTermLock,
      saveRemark, addDisciplineLog, decideReport, addManagedUser, toggleManagedUser,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}
