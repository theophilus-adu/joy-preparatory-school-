export type Role = 'proprietor' | 'headteacher' | 'teacher' | 'accountant'

export interface FamilyUser {
  name: string
  email: string
  role: 'parent' | 'student'
}

export interface SessionUser {
  name: string
  email: string
  role: Role
  staffId?: string
}

export type Term = 'Term 1' | 'Term 2' | 'Term 3'
export const TERMS: Term[] = ['Term 1', 'Term 2', 'Term 3']

export interface TermDates {
  start: string
  end: string
  examStart: string
  examEnd: string
  holidays: string[]
}

export interface School {
  name: string
  motto: string
  address: string
  phone: string
  email: string
  headteacher?: string
  academicYear: string
  currentTerm: Term
  /** GES continuous assessment weighting: 30% SBA + 70% exam, or 40% + 60%. */
  assessmentWeight: 30 | 40
  termDates: Record<Term, TermDates>
  daysOff?: Record<string, string>
  moneyFrom?: string | null
  payrollBudget: number
}

export interface ClassRoom {
  id: string
  name: string
  level: 'Pre-school' | 'Kindergarten' | 'Primary' | 'JHS'
  teacherId?: string
}

export interface Student {
  id: string
  studentId: string
  firstName: string
  lastName: string
  gender: 'Male' | 'Female'
  dob: string
  classId: string
  house: string
  guardianName: string
  guardianPhone: string
  address: string
  admissionDate: string
  status: 'active' | 'inactive'
}

export interface Staff {
  id: string
  staffId: string
  firstName: string
  lastName: string
  gender: 'Male' | 'Female'
  position: string
  department: string
  phone: string
  email: string
  joinedOn: string
  baseSalary?: number
  status: 'active' | 'left'
  canReset: boolean
}

export type SubjectLevel = Extract<ClassRoom['level'], 'Primary' | 'JHS'>

export interface Subject {
  id: string
  name: string
  code: string
  /** Class levels where the subject is taught. */
  levels: ClassRoom['level'][]
  /** Archived subjects keep their history but leave grade entry and allocations. */
  active: boolean
  /** Seeded GES subject; custom subjects are added by the school. */
  isDefault: boolean
  /** Optional curriculum note shown to administrators. */
  description?: string
}

export type AttendanceStatus = 'present' | 'absent' | 'late'

/** date (YYYY-MM-DD) -> studentId -> status */
export type AttendanceBook = Record<string, Record<string, AttendanceStatus>>

export interface Score {
  studentId: string
  subjectId: string
  term: Term
  classScore: number | null
  examScore: number | null
}

export interface GradeBand {
  grade: string
  min: number
  max: number
  remark: string
}

export interface GradeScales {
  basic: GradeBand[]
  jhs: GradeBand[]
}

export interface FeeItem {
  id: string
  label: string
  amount: number
}

export interface FeeStructure {
  id: string
  classId: string
  term: Term
  items: FeeItem[]
}

export interface Invoice {
  id: string
  invoiceNo: string
  studentId: string
  academicYear: string
  term: Term
  description: string
  items: FeeItem[]
  amount: number
  /** Value of approved scholarships / waivers applied to this invoice. */
  waiverAmount: number
  dueDate: string
  createdAt: string
}

export type PaymentMethod = 'Cash' | 'MTN MoMo' | 'Telecel Cash' | 'AT Money' | 'Bank Deposit'

export interface Payment {
  id: string
  invoiceId: string
  amount: number
  method: PaymentMethod
  reference: string
  date: string
  recordedBy: string
  voided?: boolean
  voidReason?: string
}

export type ExpenseCategory = 'Salaries' | 'Utilities' | 'Supplies' | 'Maintenance' | 'Transport' | 'PTA' | 'Other'

export interface Expense {
  id: string
  date: string
  category: ExpenseCategory
  vendor: string
  description: string
  amount: number
  reference: string
  recordedBy: string
}

export type WaiverStatus = 'pending' | 'approved' | 'rejected'

export interface WaiverRequest {
  id: string
  studentId: string
  invoiceId: string
  amount: number
  reason: string
  requestedBy: string
  requestedAt: string
  status: WaiverStatus
  decidedBy?: string
  decidedAt?: string
}

export type AuditTone = 'info' | 'warning' | 'critical'

export interface AuditEvent {
  id: string
  at: string
  actor: string
  action: string
  target: string
  detail: string
  tone: AuditTone
  category: 'finance' | 'academic' | 'security' | 'system'
}

export interface Assignment {
  id: string
  staffId: string
  classId: string
  subjectId: string
}

export type SubmissionStatus = 'draft' | 'submitted' | 'approved' | 'returned'

export interface MarksheetSubmission {
  id: string
  classId: string
  subjectId: string
  term: Term
  staffId: string
  status: SubmissionStatus
  submittedAt?: string
  reviewedAt?: string
  reviewedBy?: string
  note?: string
}

export interface Remark {
  id: string
  studentId: string
  term: Term
  conduct: string
  attitude: string
  interest: string
  comment: string
  headComment: string
  updatedBy: string
  updatedAt: string
}

export interface DisciplineLog {
  id: string
  studentId: string
  date: string
  incident: string
  action: string
  recordedBy: string
}

export interface TermState {
  term: Term
  gradesLocked: boolean
  reportsApproved: boolean
  override?: { by: string; at: string; note: string }
}

export interface ReportApproval {
  id: string
  studentId: string
  term: Term
  status: 'approved' | 'returned'
  by: string
  at: string
}

export interface ManagedUser {
  id: string
  name: string
  email: string
  role: 'headteacher' | 'accountant'
  status: 'active' | 'suspended'
  addedBy: string
  addedAt: string
}

export interface AppData {
  school: School
  classes: ClassRoom[]
  students: Student[]
  staff: Staff[]
  subjects: Subject[]
  attendance: AttendanceBook
  scores: Score[]
  feeStructures: FeeStructure[]
  invoices: Invoice[]
  payments: Payment[]
  expenses: Expense[]
  waivers: WaiverRequest[]
  auditLog: AuditEvent[]
  assignments: Assignment[]
  submissions: MarksheetSubmission[]
  remarks: Remark[]
  discipline: DisciplineLog[]
  terms: TermState[]
  reportApprovals: ReportApproval[]
  managedUsers: ManagedUser[]
  gradeScales: GradeScales
}
