import type {
  AppData,
  Assignment,
  AttendanceBook,
  AuditEvent,
  ClassRoom,
  DisciplineLog,
  Expense,
  ExpenseCategory,
  FeeItem,
  FeeStructure,
  Invoice,
  MarksheetSubmission,
  Payment,
  PaymentMethod,
  Remark,
  ReportApproval,
  Score,
  Staff,
  Student,
  Subject,
  Term,
  WaiverRequest,
} from './types'
import { TERMS } from './types'
import { DEFAULT_GRADE_BANDS, recentSchoolDays, toISODate } from './utils'

// Small deterministic PRNG so the demo data is stable between reloads/resets.
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const MALE_NAMES = ['Kwame', 'Kofi', 'Kwabena', 'Yaw', 'Kwaku', 'Kojo', 'Kwasi', 'Nana', 'Emmanuel', 'Daniel', 'Samuel', 'Prince', 'Elikem', 'Selorm', 'Nii', 'Fiifi', 'Jeremiah', 'Caleb', 'Joshua', 'Benjamin']
const FEMALE_NAMES = ['Ama', 'Akua', 'Abena', 'Yaa', 'Afua', 'Adwoa', 'Esi', 'Efua', 'Akosua', 'Naa', 'Abigail', 'Priscilla', 'Mavis', 'Delali', 'Esinam', 'Grace', 'Joy', 'Nhyira', 'Maame', 'Elorm']
const SURNAMES = ['Mensah', 'Owusu', 'Boateng', 'Asante', 'Osei', 'Agyeman', 'Appiah', 'Addo', 'Quaye', 'Tetteh', 'Ansah', 'Darko', 'Amoah', 'Frimpong', 'Acheampong', 'Badu', 'Danso', 'Gyamfi', 'Kumi', 'Lartey', 'Nkansah', 'Ofori', 'Sarpong', 'Yeboah', 'Agbeko', 'Dzidzornu']
const AREAS = ['Adenta', 'Madina', 'East Legon', 'Haatso', 'Ashongman', 'Dome', 'Kwabenya', 'Taifa', 'Pokuase', 'Oyarifa']
export const HOUSES = ['Aggrey', 'Nkrumah', 'Yaa Asantewaa', 'Guggisberg']

const CLASS_DEFS: Pick<ClassRoom, 'name' | 'level'>[] = [
  { name: 'Creche', level: 'Pre-school' },
  { name: 'Nursery 1', level: 'Pre-school' },
  { name: 'Nursery 2', level: 'Pre-school' },
  { name: 'KG 1', level: 'Kindergarten' },
  { name: 'KG 2', level: 'Kindergarten' },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ name: `Basic ${n}`, level: 'Primary' as const })),
  ...[1, 2, 3].map((n) => ({ name: `JHS ${n}`, level: 'JHS' as const })),
]

const CLASS_AGE = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]

const GES_LEVELS: Subject['levels'] = ['Primary', 'JHS']

const SUBJECTS: Subject[] = [
  { id: 'sub-eng', name: 'English Language', code: 'ENG', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-mat', name: 'Mathematics', code: 'MAT', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-sci', name: 'Integrated Science', code: 'SCI', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-soc', name: 'Social Studies', code: 'SOC', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-rme', name: 'Religious & Moral Ed.', code: 'RME', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-ict', name: 'Computing', code: 'ICT', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-twi', name: 'Ghanaian Language', code: 'GHL', levels: GES_LEVELS, active: true, isDefault: true },
  { id: 'sub-cad', name: 'Creative Arts & Design', code: 'CAD', levels: GES_LEVELS, active: true, isDefault: true },
  // A school-added subject to demonstrate curriculum customisation.
  {
    id: 'sub-cte',
    name: 'Career Technology',
    code: 'CTE',
    levels: ['JHS'],
    active: true,
    isDefault: false,
    description: 'Practical technology elective added for the revised JHS curriculum.',
  },
]

const STAFF_POSITIONS: [string, string][] = [
  ['Assistant Headteacher', 'Administration'],
  ['Administrator', 'Administration'],
  ['Librarian', 'Academic'],
  ['School Nurse', 'Health'],
]

export const FEE_LABELS = ['Tuition', 'PTA Levy', 'ICT Fee', 'Mock Exam Fee'] as const

export function feeItemsFor(level: ClassRoom['level'], amount: number): FeeItem[] {
  const pta = Math.round((amount * 0.1) / 10) * 10
  const ict = Math.round((amount * 0.1) / 10) * 10
  const mock = level === 'JHS' ? 200 : 0
  return [
    { id: 'fee-tuition', label: 'Tuition', amount: amount - pta - ict - mock },
    { id: 'fee-pta', label: 'PTA Levy', amount: pta },
    { id: 'fee-ict', label: 'ICT Fee', amount: ict },
    ...(mock ? [{ id: 'fee-mock', label: 'Mock Exam Fee', amount: mock }] : []),
  ].filter((i) => i.amount > 0)
}

export function generateMockData(): AppData {
  const rand = mulberry32(20260901)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)]
  const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min
  const phone = () => `0${pick(['24', '54', '55', '20', '50', '27'])}${int(1000000, 9999999)}`
  const thisYear = new Date().getFullYear()

  // --- Staff: named demo accounts first, then a class teacher per class and admin roles.
  const staff: Staff[] = []
  const addStaff = (input: Omit<Staff, 'id' | 'staffId' | 'status' | 'canReset'> & Partial<Pick<Staff, 'id' | 'staffId'>>) => {
    const n = staff.length + 1
    const member: Staff = {
      ...input,
      status: 'active',
      canReset: false,
      id: input.id ?? `stf-${n}`,
      staffId: input.staffId ?? `JPS-T${String(n).padStart(3, '0')}`,
    }
    staff.push(member)
    return member
  }

  addStaff({
    id: 'stf-1', staffId: 'JPS-T001', firstName: 'Kofi', lastName: 'Asante', gender: 'Male',
    position: 'Headteacher', department: 'Administration', phone: '0244123456',
    email: 'head@joyprep.edu.gh', joinedOn: '2016-09-01',
  })
  addStaff({
    id: 'stf-2', staffId: 'JPS-T002', firstName: 'Yaw', lastName: 'Boateng', gender: 'Male',
    position: 'Accountant', department: 'Finance', phone: '0244234567',
    email: 'accounts@joyprep.edu.gh', joinedOn: '2018-09-01',
  })
  addStaff({
    id: 'stf-3', staffId: 'JPS-T003', firstName: 'Ama', lastName: 'Owusu', gender: 'Female',
    position: 'Subject Teacher', department: 'JHS', phone: '0244345678',
    email: 'teacher@joyprep.edu.gh', joinedOn: '2020-09-01',
  })

  const makeStaff = (position: string, department: string): Staff => {
    const gender = rand() < 0.6 ? 'Female' : 'Male'
    const firstName = pick(gender === 'Male' ? MALE_NAMES : FEMALE_NAMES)
    const lastName = pick(SURNAMES)
    return addStaff({
      position,
      department,
      gender,
      firstName,
      lastName,
      phone: phone(),
      email: `${firstName}.${lastName}`.toLowerCase() + '@joyprep.edu.gh',
      joinedOn: toISODate(new Date(int(2012, 2025), int(0, 11), int(1, 28))),
    })
  }
  for (const [pos, dept] of STAFF_POSITIONS) makeStaff(pos, dept)

  const classes: ClassRoom[] = CLASS_DEFS.map((c, i) => {
    const teacher = makeStaff('Class Teacher', c.level === 'JHS' ? 'JHS' : c.level === 'Primary' ? 'Primary' : 'Early Years')
    return { id: `cls-${i + 1}`, ...c, teacherId: teacher.id }
  })

  // --- Students
  const students: Student[] = []
  classes.forEach((cls, ci) => {
    const count = int(9, 15)
    for (let i = 0; i < count; i++) {
      const gender = rand() < 0.5 ? 'Female' : 'Male'
      const lastName = pick(SURNAMES)
      const n = students.length + 1
      const birthYear = thisYear - CLASS_AGE[ci]
      students.push({
        id: `stu-${n}`,
        studentId: `JPS${String(thisYear).slice(2)}${String(n).padStart(4, '0')}`,
        firstName: pick(gender === 'Male' ? MALE_NAMES : FEMALE_NAMES),
        lastName,
        gender,
        dob: toISODate(new Date(birthYear, int(0, 11), int(1, 28))),
        classId: cls.id,
        house: pick(HOUSES),
        guardianName: `${rand() < 0.5 ? 'Mr.' : 'Mrs.'} ${pick(rand() < 0.5 ? MALE_NAMES : FEMALE_NAMES)} ${lastName}`,
        guardianPhone: phone(),
        address: `${pick(AREAS)}, Accra`,
        admissionDate: toISODate(new Date(thisYear - int(0, Math.min(ci, 6)), 8, int(1, 15))),
        status: rand() < 0.97 ? 'active' : 'inactive',
      })
    }
  })

  // --- Attendance for the last 15 school days (excluding today so it can be marked live)
  const attendance: AttendanceBook = {}
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  for (const day of recentSchoolDays(15, yesterday)) {
    attendance[day] = {}
    for (const s of students) {
      if (s.status !== 'active') continue
      const r = rand()
      attendance[day][s.id] = r < 0.9 ? 'present' : r < 0.95 ? 'late' : 'absent'
    }
  }

  // --- Scores for Basic 1 and up, current term. Default policy is 30% SBA + 70% exam.
  const scores: Score[] = []
  const classLevelById = new Map(classes.map((c) => [c.id, c.level]))
  const gradedClassIds = new Set(classes.filter((c) => c.level === 'Primary' || c.level === 'JHS').map((c) => c.id))
  for (const s of students) {
    if (!gradedClassIds.has(s.classId)) continue
    const level = classLevelById.get(s.classId)
    if (level !== 'Primary' && level !== 'JHS') continue
    const ability = 0.45 + rand() * 0.45
    for (const sub of SUBJECTS.filter((x) => x.levels.includes(level))) {
      const a = Math.min(0.98, Math.max(0.2, ability + (rand() - 0.5) * 0.25))
      scores.push({
        studentId: s.id,
        subjectId: sub.id,
        term: 'Term 1',
        classScore: Math.round(30 * a),
        examScore: Math.round(70 * Math.min(0.99, a + (rand() - 0.5) * 0.15)),
      })
    }
  }

  // --- Fee structures, one per class and term.
  const feeStructures: FeeStructure[] = []
  const feeByLevel: Record<ClassRoom['level'], number> = {
    'Pre-school': 1200,
    Kindergarten: 1450,
    Primary: 1800,
    JHS: 2200,
  }
  for (const cls of classes) {
    for (const term of TERMS) {
      feeStructures.push({
        id: `fs-${cls.id}-${term}`,
        classId: cls.id,
        term,
        items: feeItemsFor(cls.level, feeByLevel[cls.level]),
      })
    }
  }

  // --- Invoices and payments for the current term.
  const invoices: Invoice[] = []
  const payments: Payment[] = []
  const methods: PaymentMethod[] = ['MTN MoMo', 'MTN MoMo', 'Telecel Cash', 'Cash', 'Bank Deposit', 'AT Money']
  const termStart = new Date(thisYear, 8, 9)
  const dueDate = new Date(thisYear, 9, 10)
  students
    .filter((s) => s.status === 'active')
    .forEach((s, i) => {
      const cls = classes.find((c) => c.id === s.classId)!
      const structure = feeStructures.find((f) => f.classId === cls.id && f.term === 'Term 1')!
      const amount = structure.items.reduce((sum, item) => sum + item.amount, 0)
      const inv: Invoice = {
        id: `inv-${i + 1}`,
        invoiceNo: `INV-${thisYear}-${String(i + 1).padStart(4, '0')}`,
        studentId: s.id,
        academicYear: `${thisYear}/${thisYear + 1}`,
        term: 'Term 1',
        description: `${cls.name} school fees`,
        items: structure.items,
        amount,
        waiverAmount: 0,
        dueDate: toISODate(dueDate),
        createdAt: toISODate(termStart),
      }
      invoices.push(inv)
      const r = rand()
      const plan = r < 0.55 ? [1] : r < 0.8 ? [0.5, 0.5] : r < 0.9 ? [0.5] : []
      plan.forEach((frac, k) => {
        const d = new Date(termStart)
        d.setDate(d.getDate() + int(0, 20) + k * 21)
        if (d > new Date()) return
        payments.push({
          id: `pay-${payments.length + 1}`,
          invoiceId: inv.id,
          amount: Math.round(inv.amount * frac),
          method: pick(methods),
          reference: `TXN${int(10000000, 99999999)}`,
          date: toISODate(d),
          recordedBy: 'Mr. Yaw Boateng',
        })
      })
    })

  // --- Waivers: a few pending requests plus one already applied.
  const waivers: WaiverRequest[] = []
  const waiverStudents = students.filter((s) => s.status === 'active').slice(3, 8)
  waiverStudents.forEach((s, i) => {
    const inv = invoices.find((x) => x.studentId === s.id)!
    const status = i === 0 ? 'approved' : 'pending'
    const amount = i === 0 ? 250 : 150 + i * 50
    if (status === 'approved') inv.waiverAmount = amount
    waivers.push({
      id: `waiver-${i + 1}`,
      studentId: s.id,
      invoiceId: inv.id,
      amount,
      reason: i === 0 ? 'Scholarship award (board decision)' : pick(['Sibling discount', 'Staff child concession', 'Financial hardship', 'Community sponsorship']),
      requestedBy: 'Mr. Yaw Boateng',
      requestedAt: toISODate(new Date(thisYear, 9, int(2, 20))),
      status,
      ...(status === 'approved' ? { decidedBy: 'Solomon Odupong Willingtong', decidedAt: toISODate(new Date(thisYear, 9, 22)) } : {}),
    })
  })

  // --- Expenses.
  const expenseCategories: ExpenseCategory[] = ['Salaries', 'Utilities', 'Supplies', 'Maintenance', 'Transport', 'PTA', 'Other']
  const expenses: Expense[] = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(thisYear, 8, int(1, 28))
    const category = pick(expenseCategories)
    return {
      id: `exp-${i + 1}`,
      date: toISODate(d),
      category,
      vendor: pick(['Accra Water', 'ECG Prepaid', 'Kumasi Book Depot', 'Adenta Hardware', 'Ghana Post', 'Local Transport', 'PTA Fund']),
      description: `${category} — ${pick(['Term supplies', 'Monthly settlement', 'Repair works', 'Operational cost'])}`,
      amount: category === 'Salaries' ? int(12000, 18000) : int(180, 2400),
      reference: `EXP-${thisYear}-${String(i + 1).padStart(3, '0')}`,
      recordedBy: 'Mr. Yaw Boateng',
    }
  })

  // --- Teacher subject allocations.
  const assignments: Assignment[] = []
  classes
    .filter((c) => c.level === 'Primary' || c.level === 'JHS')
    .forEach((cls) => {
      for (const sub of SUBJECTS.filter((x) => x.levels.includes(cls.level))) {
        const demoTeacher = cls.level === 'JHS' && ['sub-eng', 'sub-mat', 'sub-soc'].includes(sub.id)
        assignments.push({
          id: `asg-${assignments.length + 1}`,
          staffId: demoTeacher ? 'stf-3' : cls.teacherId!,
          classId: cls.id,
          subjectId: sub.id,
        })
      }
    })

  // --- Marksheet submissions with a mix of states so approvals are demonstrable.
  const submissions: MarksheetSubmission[] = assignments
    .map((a, i) => {
      const demoCycle: MarksheetSubmission['status'][] = ['draft', 'submitted', 'approved']
      const otherCycle: MarksheetSubmission['status'][] = ['approved', 'approved', 'submitted']
      const status = a.staffId === 'stf-3' ? demoCycle[i % 3] : otherCycle[i % 3]
      return {
        id: `sub-${i + 1}`,
        classId: a.classId,
        subjectId: a.subjectId,
        term: 'Term 1' as Term,
        staffId: a.staffId,
        status,
        ...(status !== 'draft' ? { submittedAt: toISODate(new Date(thisYear, 9, int(3, 18))) } : {}),
        ...(status === 'approved' || status === 'returned' ? { reviewedAt: toISODate(new Date(thisYear, 9, int(19, 25))), reviewedBy: 'Mr. Kofi Asante' } : {}),
        ...(status === 'returned' ? { note: 'Please check the exam totals again.' } : {}),
      }
    })

  // --- Form teacher remarks for JHS students.
  const remarkComments = [
    'A focused and respectful student who contributes well in class.',
    'Steady progress this term. More consistency in homework is needed.',
    'Shows genuine interest in class activities and supports peers.',
    'Conduct is good; encourage more participation in group work.',
  ]
  const remarks: Remark[] = students
    .filter((s) => classes.find((c) => c.id === s.classId)?.level === 'JHS')
    .map((s, i) => ({
      id: `rem-${i + 1}`,
      studentId: s.id,
      term: 'Term 1',
      conduct: i % 4 === 0 ? 'Excellent' : i % 4 === 1 ? 'Good' : 'Satisfactory',
      attitude: i % 3 === 0 ? 'Very positive' : 'Positive',
      interest: i % 5 === 0 ? 'High' : 'Moderate',
      comment: remarkComments[i % remarkComments.length],
      headComment: '',
      updatedBy: 'Ms. Ama Owusu',
      updatedAt: toISODate(new Date(thisYear, 9, 20)),
    }))

  const discipline: DisciplineLog[] = students.filter((s) => s.status === 'active').slice(9, 13).map((s, i) => ({
    id: `dis-${i + 1}`,
    studentId: s.id,
    date: toISODate(new Date(thisYear, 9, int(2, 22))),
    incident: pick(['Late arrival on three occasions', 'Disruptive behaviour in class', 'Incomplete homework repeatedly', 'Minor disagreement with a peer']),
    action: pick(['Verbal warning issued', 'Parent contacted', 'Counselling session held', 'Behaviour contract signed']),
    recordedBy: 'Mr. Kofi Asante',
  }))

  const reportApprovals: ReportApproval[] = students
    .filter((s) => classes.find((c) => c.id === s.classId)?.level === 'JHS')
    .slice(0, 6)
    .map((s, i) => ({
      id: `rap-${i + 1}`,
      studentId: s.id,
      term: 'Term 1',
      status: i < 4 ? 'approved' : 'returned',
      by: 'Mr. Kofi Asante',
      at: toISODate(new Date(thisYear, 9, 24)),
    }))

  const auditLog: AuditEvent[] = [
    { id: 'aud-1', at: `${toISODate(new Date(thisYear, 8, 9))}T08:00:00.000Z`, actor: 'System', action: 'Academic year opened', target: `${thisYear}/${thisYear + 1}`, detail: 'Term 1 timetable and fee structures published.', tone: 'info', category: 'system' },
    { id: 'aud-2', at: `${toISODate(new Date(thisYear, 9, 11))}T10:24:00.000Z`, actor: 'Mr. Yaw Boateng', action: 'Payment recorded', target: invoices[0]?.invoiceNo ?? 'INV', detail: 'MTN MoMo payment posted to the fee ledger.', tone: 'info', category: 'finance' },
    { id: 'aud-3', at: `${toISODate(new Date(thisYear, 9, 18))}T14:05:00.000Z`, actor: 'Ms. Ama Owusu', action: 'Marksheet submitted', target: 'JHS 1 · English Language', detail: 'Submitted for headteacher review.', tone: 'info', category: 'academic' },
    { id: 'aud-4', at: `${toISODate(new Date(thisYear, 9, 20))}T09:12:00.000Z`, actor: 'Mr. Yaw Boateng', action: 'Waiver requested', target: 'Scholarship discount', detail: 'Submitted to the Proprietor for approval.', tone: 'warning', category: 'finance' },
    { id: 'aud-5', at: `${toISODate(new Date(thisYear, 9, 22))}T16:40:00.000Z`, actor: 'Solomon Odupong Willingtong', action: 'Waiver approved', target: 'Scholarship discount', detail: 'Approved a GHS 250 concession.', tone: 'info', category: 'finance' },
  ]

  return {
    school: {
      name: 'Joy Preparatory School',
      motto: 'The Anointed',
      address: 'P.O. Box MJ43, Mankrong Junction, Central Region',
      phone: '059 782 2066',
      email: 'info@joyprep.edu.gh',
      academicYear: `${thisYear}/${thisYear + 1}`,
      currentTerm: 'Term 1',
      assessmentWeight: 30,
      payrollBudget: 186000,
      termDates: {
        'Term 1': { start: toISODate(new Date(thisYear, 8, 9)), end: toISODate(new Date(thisYear, 11, 18)), examStart: toISODate(new Date(thisYear, 10, 24)), examEnd: toISODate(new Date(thisYear, 11, 5)), holidays: [toISODate(new Date(thisYear, 9, 5))] },
        'Term 2': { start: toISODate(new Date(thisYear + 1, 0, 6)), end: toISODate(new Date(thisYear + 1, 3, 2)), examStart: toISODate(new Date(thisYear + 1, 2, 17)), examEnd: toISODate(new Date(thisYear + 1, 2, 28)), holidays: [toISODate(new Date(thisYear + 1, 1, 12))] },
        'Term 3': { start: toISODate(new Date(thisYear + 1, 3, 20)), end: toISODate(new Date(thisYear + 1, 6, 10)), examStart: toISODate(new Date(thisYear + 1, 5, 16)), examEnd: toISODate(new Date(thisYear + 1, 5, 27)), holidays: [toISODate(new Date(thisYear + 1, 4, 29))] },
      },
    },
    classes,
    students,
    staff,
    subjects: SUBJECTS,
    attendance,
    scores,
    feeStructures,
    invoices,
    payments,
    expenses,
    waivers,
    auditLog,
    assignments,
    submissions,
    remarks,
    discipline,
    terms: TERMS.map((term) => ({ term, gradesLocked: term !== 'Term 1', reportsApproved: false })),
    reportApprovals,
    managedUsers: [
      { id: 'mu-1', name: 'Mr. Kofi Asante', email: 'head@joyprep.edu.gh', role: 'headteacher', status: 'active', addedBy: 'Solomon Odupong Willingtong', addedAt: '2016-09-01' },
      { id: 'mu-2', name: 'Mr. Yaw Boateng', email: 'accounts@joyprep.edu.gh', role: 'accountant', status: 'active', addedBy: 'Solomon Odupong Willingtong', addedAt: '2018-09-01' },
    ],
    gradeScales: { basic: DEFAULT_GRADE_BANDS, jhs: DEFAULT_GRADE_BANDS },
  }
}
