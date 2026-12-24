export interface ArchiveTerm {
  id: number
  label: string
  yearId: number
  year: string
  start: string
  end: string
  isCurrent: boolean
}

export interface ArchiveYear {
  id: number
  name: string
  start: string
  end: string
  isCurrent: boolean
  pupilsWithResults: number | null
  billed: number | null
  collected: number | null
  terms: ArchiveTerm[]
}

export interface ResultSubject {
  subject: string
  classScore: number | null
  examScore: number | null
  total: number
  grade: string | null
  position: number
}

export interface ResultRow {
  studentId: number
  indexNumber: string
  name: string
  className: string
  total: number
  average: number
  position: number
  classSize: number
  daysPresent: number
  daysTotal: number
  approved: boolean
  remark: string | null
  headRemark: string | null
  subjects: ResultSubject[]
}

export interface FeeRow {
  studentId: number
  indexNumber: string
  name: string
  className: string
  invoiceNo: string
  billed: number
  waived: number
  total: number
  paid: number
  balance: number
  status: string
}

export interface FeePayment {
  receiptNumber: string
  name: string
  amount: number
  method: string
  date: string | null
  voided: boolean
}

export interface FeesResponse {
  term: string
  totals: { billed: number; collected: number; outstanding: number; pupils: number }
  rows: FeeRow[]
  payments: FeePayment[]
}

export interface AttendanceRow {
  className: string
  present: number
  late: number
  absent: number
  excused: number
  marks: number
  rate: number | null
}

export interface TeachingRow {
  teacher: string
  className: string
  subject: string
}

export interface PupilHit {
  id: number
  indexNumber: string
  name: string
  status: string
  className: string
}

export interface PupilHistory {
  id: number
  indexNumber: string
  name: string
  status: string
  className: string
  admitted: string
  results: {
    termId: number
    term: string
    year: string
    className: string
    average: number
    position: number
    classSize: number
    daysPresent: number
    daysTotal: number
    subjects: { subject: string; total: number; grade: string | null; position: number }[]
  }[]
  fees: { term: string; year: string; total: number; paid: number; balance: number }[] | null
  moves: { year: string; from: string; to: string; outcome: string }[]
}
