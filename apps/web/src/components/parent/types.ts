export interface Overview {
  guardian: string
  school: string
  children: Child[]
}

export interface Child {
  id: string
  studentId: string
  name: string
  className: string
  fees: {
    billed: number
    paid: number
    balance: number
    invoices: { id: number; number: string; term: string; total: number; paid: number; balance: number; dueDate: string }[]
    payments: { id: number; receipt: string; amount: number; date: string | null }[]
  }
  attendance: {
    present: number
    absent: number
    late: number
    excused: number
    days: number
    rate: number | null
    recent: { date: string; status: string }[]
  }
  results: {
    termId: number
    term: string
    academicYear: string
    position: number | null
    classSize: number | null
    average: number | null
    classAverage: number | null
    remark: string | null
    headRemark: string | null
    subjects: {
      subject: string
      classScore: number | null
      examScore: number | null
      total: number | null
      grade: string | null
      position: number | null
      classAverage: number | null
    }[]
  }[]
}

export type TabKey = 'overview' | 'notices' | 'messages' | 'homework' | 'behaviour' | 'feedback'

export const TAB_LABEL: Record<TabKey, string> = {
  overview: 'Overview',
  notices: 'Notices',
  messages: 'Messages',
  homework: 'Homework',
  behaviour: 'Conduct',
  feedback: 'Feedback',
}

export const TAB_ORDER: TabKey[] = ['overview', 'notices', 'messages', 'homework', 'behaviour', 'feedback']
