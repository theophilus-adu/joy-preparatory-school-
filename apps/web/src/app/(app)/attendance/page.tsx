'use client'

import { CheckCheck, Save } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar, Badge, Button, Card, CardHeader, EmptyState, PageHeader, SaveBar, Toast, UnsavedChangesDialog } from '@/components/ui'
import { classIdsFor, hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { AttendanceStatus } from '@/lib/types'
import { useUnsavedChanges } from '@/lib/use-unsaved-changes'
import { cn, formatDate, recentSchoolDays, todayISO } from '@/lib/utils'

const OPTIONS: { value: AttendanceStatus; label: string; on: string }[] = [
  { value: 'present', label: 'Present', on: 'bg-emerald-600 text-white ring-emerald-500' },
  { value: 'late', label: 'Late', on: 'bg-amber-500 text-white ring-amber-400' },
  { value: 'absent', label: 'Absent', on: 'bg-red-600 text-white ring-red-500' },
]

const CELL = { present: 'bg-emerald-400', late: 'bg-amber-400', absent: 'bg-red-400' }
const CELL_LABEL = { present: 'Present', late: 'Late', absent: 'Absent' }

export default function AttendancePage() {
  const { data, user, setAttendance } = useStore()
  const params = useSearchParams()
  const allowedClassIds = useMemo(() => classIdsFor(user, data), [user, data])
  const availableClasses = useMemo(
    () => user?.role === 'teacher'
      ? data.classes.filter((c) => allowedClassIds.has(c.id))
      : data.classes,
    [data.classes, allowedClassIds, user],
  )
  const [classId, setClassId] = useState(() => {
    const requested = params.get('class')
    return requested && availableClasses.some((c) => c.id === requested) ? requested : availableClasses[0]?.id ?? data.classes[0]?.id ?? ''
  })
  const [date, setDate] = useState(todayISO())
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({})
  const [dirty, setDirty] = useState(false)
  const typed = useRef(marks)
  typed.current = marks
  const [toast, setToast] = useState<string | null>(null)
  const canMark = hasPermission(user, 'attendance.mark')
  const unsaved = useUnsavedChanges(dirty)

  useEffect(() => {
    if (classId && !availableClasses.some((c) => c.id === classId)) setClassId(availableClasses[0]?.id ?? '')
  }, [classId, availableClasses])

  // Follow ?class= links (e.g. from the dashboard to-do list) while already on this page.
  const requestedClass = params.get('class')
  useEffect(() => {
    if (requestedClass && availableClasses.some((c) => c.id === requestedClass)) unsaved.guard(() => setClassId(requestedClass))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedClass])

  const students = useMemo(
    () => data.students.filter((s) => s.classId === classId && s.status === 'active').sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [data.students, classId],
  )

  const saved = data.attendance[date]
  const alreadyTaken = !!saved && students.some((s) => saved[s.id])

  const loadSaved = () => {
    const existing = data.attendance[date] ?? {}
    setMarks(Object.fromEntries(students.filter((s) => existing[s.id]).map((s) => [s.id, existing[s.id]])))
    setDirty(false)
  }

  // Load the saved register whenever the class or date changes.
  useEffect(() => {
    loadSaved()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, date])

  const dow = new Date(date + 'T00:00:00').getDay()
  const isWeekend = dow === 0 || dow === 6
  const dayOff = isWeekend ? undefined : data.school.daysOff?.[date]

  const counts = { present: 0, late: 0, absent: 0 }
  for (const s of students) if (marks[s.id]) counts[marks[s.id]]++
  const markedCount = counts.present + counts.late + counts.absent
  const unmarked = students.length - markedCount
  const className = data.classes.find((c) => c.id === classId)?.name ?? ''

  const mark = (id: string, v: AttendanceStatus) => {
    setMarks((m) => ({ ...m, [id]: v }))
    setDirty(true)
  }

  // Only fills students without a mark; late/absent choices are kept.
  const markAllPresent = () => {
    setMarks((m) => ({ ...Object.fromEntries(students.map((s) => [s.id, 'present' as const])), ...m }))
    setDirty(true)
  }

  const save = async () => {
    const result = await setAttendance(date, marks)
    if (!result) return false
    setDirty(typed.current !== marks)
    setToast(
      result.skipped.length
        ? `Register saved. Left out ${result.skipped.join(', ')}: no longer in this class`
        : `Register saved for ${className}, ${formatDate(date)}`,
    )
    return true
  }

  const historyDays = recentSchoolDays(10, new Date(date + 'T00:00:00'), (d) => Boolean(data.school.daysOff?.[d]) && !data.attendance[d]).reverse()

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Choose a class and date, tap Present, Late or Absent for each student, then save the register."
      />

      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-4 p-4">
          <label className="block w-full sm:w-auto">
            <span className="label">Class</span>
            <select className="input sm:w-44" value={classId} onChange={(e) => { const v = e.target.value; unsaved.guard(() => setClassId(v)) }}>
              {availableClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block w-full sm:w-auto">
            <span className="label">Date</span>
            <input
              type="date"
              className="input sm:w-44"
              value={date}
              max={todayISO()}
              onChange={(e) => { const v = e.target.value; if (v) unsaved.guard(() => setDate(v)) }}
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 pb-1 text-sm">
            <Badge tone="green">{counts.present} present</Badge>
            <Badge tone="amber">{counts.late} late</Badge>
            <Badge tone="red">{counts.absent} absent</Badge>
            {unmarked > 0 && <Badge>{unmarked} not marked</Badge>}
          </div>
          {canMark && (
          <div className="grid w-full gap-2 sm:ml-auto sm:flex sm:w-auto">
            <Button
              variant="secondary"
              onClick={markAllPresent}
              disabled={students.length === 0 || unmarked === 0}
              title="Marks every student who isn’t marked yet as present. Late and absent marks are kept."
            >
              <CheckCheck className="h-4 w-4" /> {markedCount === 0 ? 'Mark all present' : 'Mark the rest present'}
            </Button>
            <Button onClick={save} disabled={!dirty}>
              <Save className="h-4 w-4" /> Save register
            </Button>
          </div>
          )}
        </div>
        {!canMark && (
          <p className="border-t border-ink-100 bg-ink-50 px-4 py-2 text-sm text-ink-700">Teachers take the registers. You can see every class here.</p>
        )}
        {isWeekend && <p className="border-t border-amber-100 bg-amber-50 px-4 py-2 text-sm text-amber-800">This date is a weekend. Make sure that’s intended.</p>}
        {dayOff && <p className="border-t border-amber-100 bg-amber-50 px-4 py-2 text-sm text-amber-800">No school on this date: {dayOff}. No register is needed.</p>}
        {canMark && alreadyTaken && !dirty && !isWeekend && !dayOff && (
          <p className="border-t border-ink-100 bg-ink-50 px-4 py-2 text-sm text-ink-700">This register was already saved for {formatDate(date)}. Any changes you make will update it.</p>
        )}
      </Card>

      <Card className="mb-6">
        {students.length === 0 ? (
          <EmptyState title="No active students in this class" description="Choose another class above." />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-3 text-sm sm:px-5">
              <span className="font-medium text-ink-800">{className} register</span>
              <span className={cn('tabular-nums', unmarked === 0 ? 'font-semibold text-emerald-700' : 'text-ink-500')}>
                {markedCount} of {students.length} marked
              </span>
            </div>
            <ul className="divide-y divide-ink-100">
              {students.map((s, i) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 sm:px-5">
                  <span className="w-6 text-right text-xs tabular-nums text-ink-400">{i + 1}</span>
                  <Avatar first={s.firstName} last={s.lastName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-950">
                      {s.lastName}, {s.firstName}
                    </p>
                    <p className="text-xs text-ink-500">{s.studentId}</p>
                  </div>
                  <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto" role="radiogroup" aria-label={`Attendance for ${s.firstName} ${s.lastName}`}>
                    {OPTIONS.map((o) => {
                      const on = marks[s.id] === o.value
                      return (
                        <button
                          key={o.value}
                          role="radio"
                          aria-checked={on}
                          disabled={!canMark}
                          onClick={() => mark(s.id, o.value)}
                          className={cn(
                            'min-h-[40px] rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:cursor-not-allowed',
                            on ? o.on : 'bg-ink-50 text-ink-600 ring-ink-200 hover:bg-ink-100 hover:text-ink-900 hover:ring-ink-300',
                          )}
                        >
                          {o.label}
                        </button>
                      )
                    })}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {students.length > 0 && (
        <Card>
          <CardHeader
            title="Recent history"
            description="Last 10 school days up to the selected date"
            action={
              <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600" aria-label="Colour key">
                {(Object.keys(CELL) as AttendanceStatus[]).map((k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <span className={cn('h-3 w-3 rounded', CELL[k])} /> {CELL_LABEL[k]}
                  </li>
                ))}
                <li className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded bg-ink-100 ring-1 ring-inset ring-ink-200" /> Not taken
                </li>
              </ul>
            }
          />
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="th">Student</th>
                  {historyDays.map((d, i) => (
                    <th key={d} className={cn('th px-1 text-center font-medium normal-case', i < historyDays.length - 3 && 'hidden sm:table-cell')}>
                      {new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </th>
                  ))}
                  <th className="th text-right">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {students.map((s) => {
                  const row = historyDays.map((d) => data.attendance[d]?.[s.id])
                  const taken = row.filter(Boolean)
                  const rate = taken.length ? Math.round((taken.filter((m) => m !== 'absent').length / taken.length) * 100) : null
                  return (
                    <tr key={s.id}>
                      <td className="td whitespace-nowrap py-2">
                        {s.lastName}, {s.firstName}
                      </td>
                      {row.map((m, i) => (
                        <td key={i} className={cn('px-1 py-2 text-center', i < row.length - 3 && 'hidden sm:table-cell')}>
                          <span
                            title={`${formatDate(historyDays[i])}: ${m ? CELL_LABEL[m] : 'Not taken'}`}
                            className={cn('inline-block h-4 w-4 rounded', m ? CELL[m] : 'bg-ink-100')}
                          />
                        </td>
                      ))}
                      <td
                        className={cn('td py-2 text-right tabular-nums', rate !== null && rate < 85 && 'font-semibold text-red-600')}
                        title={rate !== null && rate < 85 ? 'Below 85% attendance' : undefined}
                      >
                        {rate !== null ? `${rate}%` : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SaveBar
        show={dirty && canMark}
        message="Register not saved yet"
        detail={unmarked > 0 ? `${unmarked} student${unmarked === 1 ? '' : 's'} still not marked` : 'Everyone is marked.'}
        saveLabel="Save register"
        onSave={save}
        onDiscard={loadSaved}
      />
      <UnsavedChangesDialog
        open={unsaved.pending}
        what="attendance marks"
        onSave={async () => {
          if (await save()) unsaved.proceed()
          else unsaved.cancel()
        }}
        onDiscard={() => {
          setDirty(false)
          unsaved.proceed()
        }}
        onCancel={unsaved.cancel}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
