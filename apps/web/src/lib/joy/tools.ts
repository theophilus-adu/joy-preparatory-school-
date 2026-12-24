import type { AdviceData } from '@/components/advice/types'
import apiClient from '../api'
import { call } from '../use-api'
import type { SaveOutcome } from '../store'
import { assignmentsFor, canAccessRoute, canEditScores, canViewClass, canViewReports, classIdsFor, hasPermission } from '../rbac'
import type { AppData, AttendanceStatus, ClassRoom, Remark, Score, SessionUser, Student, Subject, Term } from '../types'
import { assessmentMax, invoiceBalance, isComplete, isSchoolDay, isTermLocked, round1, scoreTotal, todayISO } from '../utils'
import { pickOne, rank, sameClassName, similarity, tokens } from './match'
import { clickButton, fillField, pointTo, readScreen } from './screen'

export type ProposalState = 'open' | 'saving' | 'saved' | 'cancelled' | 'failed'

interface Base {
  id: string
  state: ProposalState
  error?: string
}

export interface RegisterRow {
  studentId: string
  name: string
  status: AttendanceStatus
}

export interface MarkRow {
  studentId: string
  name: string
  classScore: number | null
  examScore: number | null
}

export type Proposal = Base &
  (
    | { kind: 'register'; classId: string; className: string; date: string; rows: RegisterRow[]; alreadyMarked: number; problems: string[] }
    | {
        kind: 'marks'
        classId: string
        className: string
        subjectId: string
        subjectName: string
        term: Term
        classMax: number
        examMax: number
        rows: MarkRow[]
        problems: string[]
      }
    | { kind: 'remark'; studentId: string; name: string; term: Term; conduct: string; attitude: string; interest: string; comment: string }
    | { kind: 'headRemark'; studentId: string; name: string; term: Term; comment: string }
    | { kind: 'discipline'; studentId: string; name: string; date: string; incident: string; action: string }
    | { kind: 'leave'; leaveType: string; start: string; end: string; reason: string }
    | { kind: 'announcement'; title: string; body: string; audience: Audience; sms: boolean }
    | { kind: 'message'; recipientId: number; recipientName: string; recipientRole: string; body: string }
    | { kind: 'complaint'; complaintKind: 'complaint' | 'suggestion'; subject: string; body: string }
    | {
        kind: 'event'
        title: string
        eventType: EventKind
        start: string
        end: string
        location: string
        description: string
        audience: Audience
      }
  )

export type Audience = 'all' | 'parents' | 'staff' | 'students'
export type EventKind = 'pta' | 'vacation' | 'sports' | 'exam' | 'holiday' | 'other'
export const EVENT_KINDS: EventKind[] = ['pta', 'vacation', 'sports', 'exam', 'holiday', 'other']
const AUDIENCES: Audience[] = ['all', 'parents', 'staff', 'students']

export type NewProposal = Proposal extends infer P ? (P extends Proposal ? Omit<P, 'id' | 'state' | 'error'> : never) : never

export interface ToolContext {
  user: SessionUser
  data: AppData
  go: (path: string) => void
  propose: (proposal: NewProposal) => void
}

export interface CommitActions {
  setAttendance: (date: string, marks: Record<string, AttendanceStatus>) => Promise<SaveOutcome | null>
  saveScores: (scores: Score[]) => Promise<SaveOutcome | null>
  saveRemark: (r: Omit<Remark, 'id' | 'updatedAt' | 'updatedBy' | 'headComment'>) => Promise<boolean>
  saveHeadRemark: (studentId: string, term: Term, comment: string) => Promise<boolean>
  addDisciplineLog: (d: { studentId: string; date: string; incident: string; action: string }) => Promise<boolean>
}

type Args = Record<string, unknown>

class ToolError extends Error {}

const waiting = (button: string) =>
  `NOT saved yet. Say it is ready for them to check, and ask them to tap ${button} on the card. Never say it is done, marked, saved or sent until the app tells you it was saved.`

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'late']
const TERMS: Term[] = ['Term 1', 'Term 2', 'Term 3']
const ISO = /^\d{4}-\d{2}-\d{2}$/

function str(args: Args, key: string) {
  const value = args[key]
  return typeof value === 'string' ? value.trim() : ''
}

function num(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value)
  return undefined
}

const fullName = (s: Student) => `${s.firstName} ${s.lastName}`

function className(data: AppData, id: string) {
  return data.classes.find((c) => c.id === id)?.name ?? 'Unknown class'
}

function staffName(data: AppData, id?: string) {
  const person = data.staff.find((s) => s.id === id)
  return person ? `${person.firstName} ${person.lastName}` : null
}

function visibleStudents(ctx: ToolContext) {
  return ctx.data.students.filter((s) => canViewClass(ctx.user, ctx.data, s.classId))
}

function findClass(ctx: ToolContext, query: string): ClassRoom {
  if (!query) throw new ToolError('Say which class.')
  const classes = ctx.data.classes.filter((c) => canViewClass(ctx.user, ctx.data, c.id))
  const scored = classes
    .map((c) => ({ c, score: sameClassName(query, c.name) }))
    .filter((r) => r.score >= 0.6)
    .sort((a, b) => b.score - a.score)
  if (!scored.length) {
    throw new ToolError(`No class called "${query}" that this user can see. Classes: ${classes.map((c) => c.name).join(', ') || 'none'}.`)
  }
  return scored[0].c
}

function findStudent(ctx: ToolContext, query: string, pool = visibleStudents(ctx)): Student {
  if (!query) throw new ToolError('Say which pupil.')
  const id = query.replace(/\s+/g, '').toLowerCase()
  const choice = pickOne(
    query,
    pool,
    (s) => [fullName(s), `${s.lastName} ${s.firstName}`],
    (s) => s.studentId.toLowerCase() === id,
  )
  if (choice.ok) return choice.item
  if (choice.reason === 'unsure') {
    const names = choice.options.map((s) => `${fullName(s)} (${className(ctx.data, s.classId)})`)
    throw new ToolError(`More than one pupil could match "${query}": ${names.join('; ')}. Ask which one.`)
  }
  throw new ToolError(`No pupil matching "${query}" that this user can see.`)
}

function findSubject(data: AppData, query: string, level?: ClassRoom['level']): Subject {
  const pool = data.subjects.filter((s) => s.active && (!level || s.levels.includes(level)))
  const code = query.replace(/\s+/g, '').toLowerCase()
  const choice = pickOne(query, pool, (s) => [s.name, s.code], (s) => s.code.toLowerCase() === code)
  if (choice.ok) return choice.item
  const loose = pool
    .map((s) => ({ s, score: Math.max(similarity(tokens(query).join(''), tokens(s.name).join('')), tokens(s.name).some((w) => tokens(query).includes(w)) ? 0.75 : 0) }))
    .sort((a, b) => b.score - a.score)
  if (loose[0] && loose[0].score >= 0.7 && (!loose[1] || loose[0].score - loose[1].score > 0.05)) return loose[0].s
  throw new ToolError(`No subject called "${query}". Subjects: ${pool.map((s) => s.name).join(', ')}.`)
}

function termOf(data: AppData, value: string): Term {
  if (!value) return data.school.currentTerm
  const match = TERMS.find((t) => t.toLowerCase() === value.toLowerCase() || t.slice(-1) === value.replace(/\D/g, ''))
  if (!match) throw new ToolError('Term must be Term 1, Term 2 or Term 3.')
  return match
}

function dayOf(value: string) {
  const day = value || todayISO()
  if (!ISO.test(day) || Number.isNaN(Date.parse(day))) throw new ToolError('Dates must look like 2026-12-21.')
  return day
}

function inTerm(data: AppData, day: string) {
  const dates = data.school.termDates[data.school.currentTerm]
  if (!dates?.start || !dates?.end) return true
  return day >= dates.start && day <= dates.end
}

function attendanceFor(data: AppData, studentIds: Set<string>, days: (day: string) => boolean) {
  const counts = { present: 0, absent: 0, late: 0, days: 0 }
  for (const [day, marks] of Object.entries(data.attendance)) {
    if (!days(day)) continue
    let touched = false
    for (const [id, status] of Object.entries(marks)) {
      if (!studentIds.has(id)) continue
      counts[status] += 1
      touched = true
    }
    if (touched) counts.days += 1
  }
  return counts
}

function studentSummary(ctx: ToolContext, args: Args) {
  const { data } = ctx
  const student = findStudent(ctx, str(args, 'student'))
  const term = data.school.currentTerm
  const attendance = attendanceFor(data, new Set([student.id]), (day) => inTerm(data, day))
  const subjects = new Map(data.subjects.map((s) => [s.id, s.name]))
  const marks = data.scores
    .filter((s) => s.studentId === student.id && s.term === term && isComplete(s))
    .map((s) => ({ subject: subjects.get(s.subjectId) ?? 'Subject', classScore: s.classScore, examScore: s.examScore, total: scoreTotal(s) }))
    .sort((a, b) => b.total - a.total)
  const invoices = data.invoices.filter((i) => i.studentId === student.id)
  const fees = invoices.length
    ? {
        billed: invoices.reduce((sum, i) => sum + i.amount - i.waiverAmount, 0),
        balance: invoices.reduce((sum, i) => sum + invoiceBalance(i, data.payments), 0),
      }
    : null
  const discipline = data.discipline.filter((d) => d.studentId === student.id)
  const remark = data.remarks.find((r) => r.studentId === student.id && r.term === term)
  return {
    id: student.id,
    name: fullName(student),
    studentId: student.studentId,
    class: className(data, student.classId),
    status: student.status,
    gender: student.gender,
    guardian: student.guardianName ? { name: student.guardianName, phone: student.guardianPhone || null } : null,
    term,
    attendanceThisTerm: attendance,
    marksThisTerm: marks.length ? { average: Math.round((marks.reduce((s, m) => s + m.total, 0) / marks.length) * 10) / 10, subjects: marks } : 'No marks yet',
    fees: fees ?? 'Not available to this user or no bills yet',
    discipline: { count: discipline.length, latest: discipline.slice(0, 2).map((d) => ({ date: d.date, incident: d.incident, action: d.action })) },
    classTeacherRemark: remark?.comment || null,
    headteacherRemark: remark?.headComment || null,
  }
}

function classSummary(ctx: ToolContext, args: Args) {
  const { data } = ctx
  const room = findClass(ctx, str(args, 'class_name'))
  const day = dayOf(str(args, 'date'))
  const pupils = data.students.filter((s) => s.classId === room.id && s.status === 'active')
  const marks = data.attendance[day] ?? {}
  const register = { present: 0, absent: 0, late: 0, notMarked: 0 }
  const absent: string[] = []
  for (const pupil of pupils) {
    const status = marks[pupil.id]
    if (status) register[status] += 1
    else register.notMarked += 1
    if (status === 'absent') absent.push(fullName(pupil))
  }
  const term = data.school.currentTerm
  const ids = new Set(pupils.map((p) => p.id))
  const subjects = data.subjects
    .filter((s) => s.active && s.levels.includes(room.level))
    .map((s) => {
      const scored = data.scores.filter((x) => x.subjectId === s.id && x.term === term && ids.has(x.studentId) && isComplete(x)).length
      const submission = data.submissions.find((x) => x.classId === room.id && x.subjectId === s.id && x.term === term)
      return { subject: s.name, pupilsWithMarks: scored, marksheet: submission?.status ?? 'not submitted' }
    })
  return {
    class: room.name,
    level: room.level,
    classTeacher: staffName(data, room.teacherId),
    pupils: pupils.length,
    boys: pupils.filter((p) => p.gender === 'Male').length,
    girls: pupils.filter((p) => p.gender === 'Female').length,
    register: { date: day, ...register, absent: absent.slice(0, 15) },
    term,
    subjects,
  }
}

function largestBalances(data: AppData) {
  const owed = new Map<string, number>()
  for (const invoice of data.invoices) {
    owed.set(invoice.studentId, (owed.get(invoice.studentId) ?? 0) + invoiceBalance(invoice, data.payments))
  }
  const students = new Map(data.students.map((s) => [s.id, s]))
  return Array.from(owed.entries())
    .filter(([, balance]) => balance > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, balance]) => {
      const s = students.get(id)
      return { name: s ? fullName(s) : 'Unknown pupil', class: s ? className(data, s.classId) : '', balance }
    })
}

async function whatToDo() {
  const { data } = await apiClient.get<AdviceData>('/api/advice')
  return {
    summary: data.summary,
    results: data.results,
    alreadyDone: data.waiting.slice(0, 10).map((i) => i.title),
    advice: data.groups.map((g) => ({
      topic: g.label,
      count: g.items.length,
      urgent: g.urgency === 3,
      totalGHS: g.value,
      items: g.items.slice(0, 5).map((i) => ({ what: i.title, why: i.why, doThis: i.step })),
    })),
    page: 'All of it is on /advice, where the user can send the ready-made messages.',
  }
}

function schoolOverview(ctx: ToolContext) {
  const { data, user } = ctx
  const today = todayISO()
  const term = data.school.currentTerm
  const state = data.terms.find((t) => t.term === term)
  const result: Record<string, unknown> = {
    today,
    academicYear: data.school.academicYear,
    term,
    termDates: data.school.termDates[term],
    schoolToday: isSchoolDay(data.school),
    noSchoolDays: data.school.daysOff ?? {},
    marksLocked: isTermLocked(state?.gradesLocked ?? false, state?.override),
    reportsApproved: state?.reportsApproved ?? false,
  }
  if (user.role !== 'accountant') {
    const visible = user.role === 'teacher' ? classIdsFor(user, data) : new Set(data.classes.map((c) => c.id))
    const marks = data.attendance[today] ?? {}
    const classes = data.classes
      .filter((c) => visible.has(c.id))
      .map((c) => {
        const pupils = data.students.filter((s) => s.classId === c.id && s.status === 'active')
        const statuses = pupils.map((p) => marks[p.id]).filter(Boolean)
        return {
          class: c.name,
          pupils: pupils.length,
          marked: statuses.length > 0,
          present: statuses.filter((s) => s === 'present').length,
          absent: statuses.filter((s) => s === 'absent').length,
          late: statuses.filter((s) => s === 'late').length,
        }
      })
    result.registerToday = {
      classesMarked: classes.filter((c) => c.marked).length,
      classesNotMarked: classes.filter((c) => !c.marked && c.pupils > 0).map((c) => c.class),
      classes,
    }
  }
  const subjects = new Map(data.subjects.map((s) => [s.id, s.name]))
  const sheet = (s: AppData['submissions'][number]) => ({ class: className(data, s.classId), subject: subjects.get(s.subjectId) ?? 'Subject', status: s.status, note: s.note ?? null })
  if (user.role === 'headteacher') {
    result.marksheetsWaiting = data.submissions.filter((s) => s.term === term && s.status === 'submitted').map(sheet)
  }
  if (user.role === 'teacher') {
    const mine = new Set(assignmentsFor(user, data).map((a) => `${a.classId}:${a.subjectId}`))
    result.myMarksheets = data.submissions.filter((s) => s.term === term && mine.has(`${s.classId}:${s.subjectId}`)).map(sheet)
  }
  if (data.payments.length || data.invoices.length) {
    const live = data.payments.filter((p) => !p.voided)
    const dates = data.school.termDates[term]
    const inThisTerm = (day: string) => !dates?.start || (day >= dates.start && day <= (dates.end || day))
    result.fees = {
      collectedToday: live.filter((p) => p.date.slice(0, 10) === today).reduce((s, p) => s + p.amount, 0),
      paymentsToday: live.filter((p) => p.date.slice(0, 10) === today).length,
      collectedThisTerm: live.filter((p) => inThisTerm(p.date.slice(0, 10))).reduce((s, p) => s + p.amount, 0),
      outstanding: data.invoices.reduce((s, i) => s + invoiceBalance(i, data.payments), 0),
      largestBalances: largestBalances(data),
      currency: 'GHS',
    }
  }
  if (hasPermission(user, 'finance.approve.waiver') || hasPermission(user, 'finance.request.waiver')) {
    result.waiversPending = data.waivers.filter((w) => w.status === 'pending').length
  }
  return result
}

function findStudents(ctx: ToolContext, args: Args) {
  const query = str(args, 'query')
  let pool = visibleStudents(ctx)
  const room = str(args, 'class_name')
  if (room) {
    const cls = findClass(ctx, room)
    pool = pool.filter((s) => s.classId === cls.id)
  }
  const id = query.replace(/\s+/g, '').toLowerCase()
  const exact = pool.filter((s) => s.studentId.toLowerCase() === id)
  const hits = exact.length ? exact : rank(query, pool, (s) => [fullName(s), `${s.lastName} ${s.firstName}`, s.firstName, s.lastName], 0.7).map((r) => r.item)
  return {
    matches: hits.slice(0, 10).map((s) => ({ name: fullName(s), studentId: s.studentId, class: className(ctx.data, s.classId), status: s.status })),
    total: hits.length,
  }
}

function proposeRegister(ctx: ToolContext, args: Args) {
  const { data, user } = ctx
  if (!hasPermission(user, 'attendance.mark')) throw new ToolError('This role views registers but cannot mark them.')
  const room = findClass(ctx, str(args, 'class_name'))
  const date = dayOf(str(args, 'date'))
  if (date > todayISO()) throw new ToolError('A register cannot be marked for a future date.')
  const fallback = str(args, 'everyone_else') as AttendanceStatus
  if (!STATUSES.includes(fallback)) throw new ToolError('everyone_else must be present, absent or late.')
  const pupils = data.students
    .filter((s) => s.classId === room.id && s.status === 'active')
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
  if (!pupils.length) throw new ToolError(`${room.name} has no active pupils.`)
  const rows: RegisterRow[] = pupils.map((p) => ({ studentId: p.id, name: fullName(p), status: fallback }))
  const problems: string[] = []
  const changes = Array.isArray(args.changes) ? args.changes : []
  for (const change of changes) {
    const entry = (change ?? {}) as Args
    const status = str(entry, 'status') as AttendanceStatus
    try {
      if (!STATUSES.includes(status)) throw new ToolError(`unknown status "${status}"`)
      const pupil = findStudent(ctx, str(entry, 'student'), pupils)
      const row = rows.find((r) => r.studentId === pupil.id)
      if (row) row.status = status
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }
  const already = data.attendance[date] ?? {}
  const alreadyMarked = pupils.filter((p) => already[p.id]).length
  ctx.propose({ kind: 'register', classId: room.id, className: room.name, date, rows, alreadyMarked, problems })
  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length
  return {
    shown: true,
    class: room.name,
    date,
    present: count('present'),
    absent: count('absent'),
    late: count('late'),
    replacesEarlierMarks: alreadyMarked > 0,
    noSchoolThatDay: data.school.daysOff?.[date] ?? null,
    problems,
    next: waiting('Save'),
  }
}

function proposeMarks(ctx: ToolContext, args: Args) {
  const { data, user } = ctx
  if (!hasPermission(user, 'academic.edit.scores')) throw new ToolError('This role cannot enter marks.')
  const room = findClass(ctx, str(args, 'class_name'))
  const subject = findSubject(data, str(args, 'subject'), room.level)
  const term = termOf(data, str(args, 'term'))
  if (!canEditScores(user, data, room.id, subject.id, term)) {
    const state = data.terms.find((t) => t.term === term)
    const sheet = data.submissions.find((s) => s.classId === room.id && s.subjectId === subject.id && s.term === term)
    if (isTermLocked(state?.gradesLocked ?? false, state?.override)) throw new ToolError(`${term} marks are locked.`)
    if (sheet?.status === 'submitted' || sheet?.status === 'approved') throw new ToolError(`The ${subject.name} marksheet for ${room.name} is already ${sheet.status}.`)
    throw new ToolError(`This user does not teach ${subject.name} in ${room.name}.`)
  }
  const { classMax, examMax } = assessmentMax(data.school.assessmentWeight)
  const pupils = data.students.filter((s) => s.classId === room.id && s.status === 'active')
  const problems: string[] = []
  const rows: MarkRow[] = []
  const entries = Array.isArray(args.marks) ? args.marks : []
  for (const raw of entries) {
    const entry = (raw ?? {}) as Args
    try {
      const pupil = findStudent(ctx, str(entry, 'student'), pupils)
      const existing = data.scores.find((s) => s.studentId === pupil.id && s.subjectId === subject.id && s.term === term)
      const cs = num(entry.class_score) ?? existing?.classScore ?? null
      const es = num(entry.exam_score) ?? existing?.examScore ?? null
      if (cs === null && es === null) throw new ToolError(`${fullName(pupil)}: no score was given`)
      if (cs !== null && (cs < 0 || cs > classMax)) throw new ToolError(`${fullName(pupil)}: class score must be 0 to ${classMax}`)
      if (es !== null && (es < 0 || es > examMax)) throw new ToolError(`${fullName(pupil)}: exam score must be 0 to ${examMax}`)
      if ([cs, es].some((n) => n !== null && round1(n) !== n)) throw new ToolError(`${fullName(pupil)}: use at most one decimal place`)
      const row = { studentId: pupil.id, name: fullName(pupil), classScore: cs, examScore: es }
      const index = rows.findIndex((r) => r.studentId === pupil.id)
      if (index >= 0) rows[index] = row
      else rows.push(row)
    } catch (error) {
      problems.push(error instanceof Error ? error.message : String(error))
    }
  }
  if (!rows.length) throw new ToolError(problems.length ? problems.join('; ') : 'No marks were given.')
  ctx.propose({ kind: 'marks', classId: room.id, className: room.name, subjectId: subject.id, subjectName: subject.name, term, classMax, examMax, rows, problems })
  return {
    shown: true,
    class: room.name,
    subject: subject.name,
    term,
    pupils: rows.length,
    missingOneScore: rows.filter((r) => !isComplete(r)).map((r) => r.name),
    limits: { classScore: classMax, examScore: examMax },
    problems,
    next: waiting('Save'),
  }
}

function proposeRemark(ctx: ToolContext, args: Args) {
  const { data, user } = ctx
  const reviewer = hasPermission(user, 'academic.approve.reports')
  const student = findStudent(ctx, str(args, 'student'))
  const term = termOf(data, str(args, 'term'))
  if (!reviewer && (user?.role !== 'teacher' || !canViewReports(user, data, student.classId))) {
    throw new ToolError('Only the class teacher and the Headteacher write this pupil’s remarks.')
  }
  if (!reviewer && data.reportApprovals.some((r) => r.studentId === student.id && r.term === term && r.status === 'approved')) {
    throw new ToolError('This report card is already approved. The Headteacher must return it first.')
  }
  const current = data.remarks.find((r) => r.studentId === student.id && r.term === term)
  const comment = str(args, 'comment')
  if (comment.length < 2) throw new ToolError('Give the comment for the report card.')
  if (reviewer && str(args, 'whose') !== 'class_teacher') {
    if (comment.length > 500) throw new ToolError('Keep the headteacher’s remark under 500 characters.')
    ctx.propose({ kind: 'headRemark', studentId: student.id, name: fullName(student), term, comment })
    return { shown: true, student: fullName(student), term, replacesEarlierRemark: !!current?.headComment, next: waiting('Save') }
  }
  ctx.propose({
    kind: 'remark',
    studentId: student.id,
    name: fullName(student),
    term,
    conduct: str(args, 'conduct') || current?.conduct || '',
    attitude: str(args, 'attitude') || current?.attitude || '',
    interest: str(args, 'interest') || current?.interest || '',
    comment,
  })
  return { shown: true, student: fullName(student), term, replacesEarlierRemark: !!current?.comment, next: waiting('Save') }
}

function proposeDiscipline(ctx: ToolContext, args: Args) {
  if (!hasPermission(ctx.user, 'discipline.manage')) throw new ToolError('This role cannot record discipline.')
  const student = findStudent(ctx, str(args, 'student'))
  const date = dayOf(str(args, 'date'))
  if (date > todayISO()) throw new ToolError('The incident date cannot be in the future.')
  const incident = str(args, 'incident')
  const action = str(args, 'action')
  if (incident.length < 3 || action.length < 2) throw new ToolError('Say what happened and what action was taken.')
  ctx.propose({ kind: 'discipline', studentId: student.id, name: fullName(student), date, incident, action })
  return { shown: true, student: fullName(student), date, next: waiting('Save') }
}

const LEAVE = ['annual', 'sick', 'maternity', 'paternity', 'study', 'compassionate', 'unpaid']

function proposeLeave(ctx: ToolContext, args: Args) {
  if (!ctx.user.staffId) throw new ToolError('Only staff members can apply for leave.')
  const leaveType = str(args, 'leave_type')
  if (!LEAVE.includes(leaveType)) throw new ToolError(`Leave type must be one of ${LEAVE.join(', ')}.`)
  const start = dayOf(str(args, 'start_date'))
  const end = dayOf(str(args, 'end_date'))
  if (end < start) throw new ToolError('The leave cannot end before it starts.')
  ctx.propose({ kind: 'leave', leaveType, start, end, reason: str(args, 'reason') })
  return { shown: true, leaveType, start, end, next: waiting('Send') }
}

function proposeAnnouncement(ctx: ToolContext, args: Args) {
  if (!['proprietor', 'headteacher'].includes(ctx.user.role)) throw new ToolError('This role cannot publish announcements.')
  const title = str(args, 'title')
  const body = str(args, 'body')
  if (title.length < 2 || body.length < 2) throw new ToolError('An announcement needs a title and a message.')
  const audience = (str(args, 'audience') || 'all') as Audience
  if (!AUDIENCES.includes(audience)) throw new ToolError('Audience must be all, parents, staff or students.')
  ctx.propose({ kind: 'announcement', title: title.slice(0, 200), body, audience, sms: args.sms === true })
  return { shown: true, title, audience, next: waiting('Publish') }
}

interface Contact {
  id: number
  name: string
  role: string
}

const ROLE_WORDS: Record<string, string[]> = {
  headmaster: ['headmaster', 'headmistress', 'headteacher', 'head teacher', 'head', 'principal', 'head of school'],
  director: ['proprietor', 'proprietress', 'director', 'owner', 'manager'],
  accountant: ['accountant', 'bursar', 'accounts', 'finance officer'],
}

const ROLE_NAME: Record<string, string> = {
  headmaster: 'Headteacher',
  director: 'Proprietor',
  accountant: 'Accountant',
  teacher: 'Teacher',
  parent: 'Parent',
  student: 'Pupil',
}

async function proposeMessage(ctx: ToolContext, args: Args) {
  const to = str(args, 'to')
  const body = str(args, 'body')
  if (!to) throw new ToolError('Say who the message is for.')
  if (!body) throw new ToolError('Write the message.')
  let contacts: Contact[]
  try {
    contacts = (await apiClient.get<Contact[]>('/messages/contacts')).data
  } catch {
    throw new ToolError('Could not load the list of people to message. The school server may not be answering.')
  }
  const wanted = to.toLowerCase().replace(/^(the|my|our)\s+/, '').trim()
  const role = Object.entries(ROLE_WORDS).find(([, words]) => words.includes(wanted))?.[0]
  let person: Contact | undefined
  if (role) {
    const holders = contacts.filter((c) => c.role === role)
    if (holders.length === 1) person = holders[0]
    else if (holders.length > 1) throw new ToolError(`More than one ${ROLE_NAME[role].toLowerCase()}: ${holders.map((c) => c.name).join('; ')}. Ask which one.`)
    else throw new ToolError(`There is no ${ROLE_NAME[role].toLowerCase()} this user can message.`)
  } else {
    const choice = pickOne(to, contacts, (c) => [c.name])
    if (choice.ok) person = choice.item
    else if (choice.reason === 'unsure') throw new ToolError(`More than one person could match "${to}": ${choice.options.map((c) => `${c.name} (${ROLE_NAME[c.role] ?? c.role})`).join('; ')}. Ask which one.`)
    else throw new ToolError(`No one called "${to}" that this user can message.`)
  }
  ctx.propose({ kind: 'message', recipientId: person.id, recipientName: person.name, recipientRole: ROLE_NAME[person.role] ?? person.role, body: body.slice(0, 4000) })
  return { shown: true, to: person.name, role: ROLE_NAME[person.role] ?? person.role, next: waiting('Send') }
}

function proposeComplaint(ctx: ToolContext, args: Args) {
  const complaintKind = str(args, 'kind') === 'suggestion' ? 'suggestion' : 'complaint'
  const subject = str(args, 'subject')
  const body = str(args, 'body')
  if (subject.length < 3 || body.length < 5) throw new ToolError('Give a short heading and say what it is about.')
  ctx.propose({ kind: 'complaint', complaintKind, subject: subject.slice(0, 200), body: body.slice(0, 4000) })
  return { shown: true, kind: complaintKind, subject, next: waiting('Send') }
}

function proposeEvent(ctx: ToolContext, args: Args) {
  if (!['proprietor', 'headteacher'].includes(ctx.user.role)) throw new ToolError('This role cannot add school events.')
  const title = str(args, 'title')
  if (title.length < 2) throw new ToolError('Give the event a title.')
  const eventType = (str(args, 'event_type') || 'other') as EventKind
  if (!EVENT_KINDS.includes(eventType)) throw new ToolError(`Event type must be one of ${EVENT_KINDS.join(', ')}.`)
  const start = dayOf(str(args, 'start_date'))
  const end = str(args, 'end_date') ? dayOf(str(args, 'end_date')) : start
  if (end < start) throw new ToolError('The event cannot end before it starts.')
  const audience = (str(args, 'audience') || 'all') as Audience
  if (!AUDIENCES.includes(audience)) throw new ToolError('Audience must be all, parents, staff or students.')
  ctx.propose({ kind: 'event', title: title.slice(0, 200), eventType, start, end, location: str(args, 'location'), description: str(args, 'description'), audience })
  return { shown: true, title, start, end, next: waiting('Publish') }
}

async function settle(path: string) {
  const started = Date.now()
  while (location.pathname !== path && Date.now() - started < 4000) {
    await new Promise((resolve) => window.setTimeout(resolve, 100))
  }
  await new Promise((resolve) => window.setTimeout(resolve, 900))
}

async function openPage(ctx: ToolContext, args: Args) {
  const page = str(args, 'page')
  if (!page.startsWith('/') || !canAccessRoute(ctx.user.role, page)) throw new ToolError(`This user cannot open ${page || 'that page'}.`)
  if (location.pathname !== page) {
    ctx.go(page)
    await settle(page)
  }
  return { opened: page, ready: location.pathname === page }
}

async function openStudent(ctx: ToolContext, args: Args) {
  const student = findStudent(ctx, str(args, 'student'))
  const path = `/students/${student.id}`
  if (location.pathname !== path) {
    ctx.go(path)
    await settle(path)
  }
  return { opened: fullName(student), class: className(ctx.data, student.classId) }
}

function pointAt(args: Args) {
  const label = str(args, 'label')
  const found = pointTo(label)
  if (!found) return { found: false, hint: 'Nothing with those words is on the screen. Call read_screen to see what is there.' }
  return { found: true, highlighted: found }
}

export async function runTool(name: string, args: Args, ctx: ToolContext): Promise<{ result: unknown; isError: boolean }> {
  try {
    const result = await (async () => {
      switch (name) {
        case 'fill_field':
          return fillField(str(args, 'label'), typeof args.value === 'boolean' ? String(args.value) : str(args, 'value'), str(args, 'row'))
        case 'click_button':
          return clickButton(str(args, 'label'), str(args, 'row'))
        case 'propose_message':
          return proposeMessage(ctx, args)
        case 'propose_complaint':
          return proposeComplaint(ctx, args)
        case 'propose_event':
          return proposeEvent(ctx, args)
        case 'open_page':
          return openPage(ctx, args)
        case 'open_student':
          return openStudent(ctx, args)
        case 'read_screen':
          return readScreen()
        case 'point_to':
          return pointAt(args)
        case 'find_students':
          return findStudents(ctx, args)
        case 'student_summary':
          return studentSummary(ctx, args)
        case 'class_summary':
          return classSummary(ctx, args)
        case 'what_to_do':
          return whatToDo()
        case 'school_overview':
          return schoolOverview(ctx)
        case 'propose_register':
          return proposeRegister(ctx, args)
        case 'propose_marks':
          return proposeMarks(ctx, args)
        case 'propose_remark':
          return proposeRemark(ctx, args)
        case 'propose_discipline':
          return proposeDiscipline(ctx, args)
        case 'propose_leave':
          return proposeLeave(ctx, args)
        case 'propose_announcement':
          return proposeAnnouncement(ctx, args)
        default:
          throw new ToolError(`Joy has no tool called ${name}.`)
      }
    })()
    return { result, isError: false }
  } catch (error) {
    const message = error instanceof ToolError ? error.message : 'Something went wrong while doing that.'
    return { result: { error: message }, isError: true }
  }
}

const leftOut = (saved: SaveOutcome) => (saved.skipped.length ? ` Not saved for ${saved.skipped.join(', ')}: no longer in this class.` : '')

export async function commitProposal(p: Proposal, actions: CommitActions): Promise<{ ok: boolean; message: string }> {
  switch (p.kind) {
    case 'register': {
      const marks = Object.fromEntries(p.rows.map((r) => [r.studentId, r.status]))
      const saved = await actions.setAttendance(p.date, marks)
      return { ok: !!saved, message: saved ? `Register saved for ${p.className} on ${p.date}.${leftOut(saved)}` : 'The register was not saved.' }
    }
    case 'marks': {
      const saved = await actions.saveScores(p.rows.map((r) => ({ studentId: r.studentId, subjectId: p.subjectId, term: p.term, classScore: r.classScore, examScore: r.examScore })))
      return { ok: !!saved, message: saved ? `${p.subjectName} marks saved for ${p.rows.length - saved.skipped.length} pupils in ${p.className}.${leftOut(saved)}` : 'The marks were not saved.' }
    }
    case 'remark': {
      const ok = await actions.saveRemark({ studentId: p.studentId, term: p.term, conduct: p.conduct, attitude: p.attitude, interest: p.interest, comment: p.comment })
      return { ok, message: ok ? `Remark saved for ${p.name}.` : 'The remark was not saved.' }
    }
    case 'headRemark': {
      const ok = await actions.saveHeadRemark(p.studentId, p.term, p.comment.trim())
      return { ok, message: ok ? `Headteacher’s remark saved for ${p.name}.` : 'The remark was not saved.' }
    }
    case 'discipline': {
      const ok = await actions.addDisciplineLog({ studentId: p.studentId, date: p.date, incident: p.incident, action: p.action })
      return { ok, message: ok ? `Discipline note saved for ${p.name}.` : 'The note was not saved.' }
    }
    case 'leave': {
      const res = await call('post', '/hr/leave', { leave_type: p.leaveType, start_date: p.start, end_date: p.end, reason: p.reason || null })
      return res.ok ? { ok: true, message: 'Leave request sent.' } : { ok: false, message: res.message }
    }
    case 'announcement': {
      const res = await call('post', '/announcements', {
        title: p.title,
        body: p.body,
        audience: p.audience,
        is_public: false,
        is_pinned: false,
        publish_at: null,
        expires_at: null,
        notify_by_sms: p.sms,
      })
      return res.ok ? { ok: true, message: `Announcement "${p.title}" published.` } : { ok: false, message: res.message }
    }
    case 'message': {
      const res = await call('post', '/messages', { recipient_id: p.recipientId, body: p.body, student_id: null })
      return res.ok ? { ok: true, message: `Message sent to ${p.recipientName}.` } : { ok: false, message: res.message }
    }
    case 'complaint': {
      const res = await call('post', '/complaints', { kind: p.complaintKind, subject: p.subject, body: p.body })
      return res.ok ? { ok: true, message: `${p.complaintKind === 'suggestion' ? 'Suggestion' : 'Complaint'} sent to the school management.` } : { ok: false, message: res.message }
    }
    case 'event': {
      const res = await call('post', '/events', {
        title: p.title,
        event_type: p.eventType,
        start_date: p.start,
        end_date: p.end || null,
        location: p.location || null,
        description: p.description || null,
        audience: p.audience,
        is_public: true,
      })
      return res.ok ? { ok: true, message: `Event "${p.title}" added to the calendar.` } : { ok: false, message: res.message }
    }
  }
}
