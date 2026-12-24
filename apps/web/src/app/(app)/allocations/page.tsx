'use client'

import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Segmented,
  StatCard,
  Toast,
  useBusy,
} from '@/components/ui'
import { hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { ClassRoom, Staff } from '@/lib/types'
import { cn, hasLeft, subjectOfferedAt, subjectsForLevel } from '@/lib/utils'

const TEACHING_POSITIONS = ['Class Teacher', 'Subject Teacher', 'Assistant Headteacher']

function LeftOption({ member }: { member?: Staff }) {
  if (!member || !hasLeft(member)) return null
  return (
    <option value={member.id} disabled>
      {member.firstName} {member.lastName} (left)
    </option>
  )
}

export default function AllocationsPage() {
  const { data, user, assignClassTeacher, setSubjectTeacher, removeAssignment } = useStore()
  const canAssign = hasPermission(user, 'academic.assign.teachers')
  const [view, setView] = useState<'class' | 'teacher'>('class')
  const [classQuery, setClassQuery] = useState('')
  const [teacherQuery, setTeacherQuery] = useState('')
  const [toast, setToast] = useState<string | null>(null)
  const [saving, run] = useBusy()
  const saveThen = (work: () => Promise<boolean>, message: string) =>
    run(async () => {
      if (await work()) setToast(message)
    })

  const allClasses = data.classes
  const gradedClasses = useMemo(
    () => data.classes.filter((c) => c.level === 'Primary' || c.level === 'JHS'),
    [data.classes],
  )
  const teachers = useMemo(
    () =>
      data.staff
        .filter(
          (s) =>
            !hasLeft(s) &&
            (TEACHING_POSITIONS.includes(s.position) ||
              data.assignments.some((a) => a.staffId === s.id) ||
              data.classes.some((c) => c.teacherId === s.id)),
        )
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [data.staff, data.assignments, data.classes],
  )

  const [classId, setClassId] = useState(gradedClasses[0]?.id ?? allClasses[0]?.id ?? '')
  const [teacherId, setTeacherId] = useState(teachers[0]?.id ?? '')

  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])
  const subjectById = useMemo(() => new Map(data.subjects.map((s) => [s.id, s])), [data.subjects])
  const staffById = useMemo(() => new Map(data.staff.map((s) => [s.id, s])), [data.staff])

  const teacherName = (id?: string) => {
    const t = id ? staffById.get(id) : undefined
    return t ? `${t.firstName} ${t.lastName}` : 'Unassigned'
  }

  useEffect(() => {
    if (!allClasses.some((c) => c.id === classId)) {
      setClassId(gradedClasses[0]?.id ?? allClasses[0]?.id ?? '')
    }
  }, [allClasses, gradedClasses, classId])

  useEffect(() => {
    if (!teachers.some((t) => t.id === teacherId)) setTeacherId(teachers[0]?.id ?? '')
  }, [teachers, teacherId])

  // --- Summary data -------------------------------------------------------
  const slotTotal = gradedClasses.reduce((count, c) => count + subjectsForLevel(data.subjects, c.level).length, 0)
  const activeAssignments = useMemo(
    () =>
      data.assignments.filter((a) => {
        const cls = classById.get(a.classId)
        const subject = subjectById.get(a.subjectId)
        return !!cls && !!subject && subjectOfferedAt(subject, cls.level)
      }),
    [data.assignments, classById, subjectById],
  )
  const slotFilled = new Set(activeAssignments.map((a) => `${a.classId}:${a.subjectId}`)).size
  const unfilled = Math.max(0, slotTotal - slotFilled)
  const formTeachers = allClasses.filter((c) => c.teacherId).length
  const deployed = new Set([
    ...activeAssignments.map((a) => a.staffId),
    ...gradedClasses.map((c) => c.teacherId).filter((v): v is string => !!v),
  ]).size

  const formClassByTeacher = useMemo(() => {
    const map = new Map<string, ClassRoom[]>()
    for (const c of data.classes) {
      if (!c.teacherId) continue
      const list = map.get(c.teacherId) ?? []
      list.push(c)
      map.set(c.teacherId, list)
    }
    return map
  }, [data.classes])

  const loadByTeacher = useMemo(() => {
    const map = new Map<string, { subjects: Set<string>; classes: Set<string> }>()
    for (const a of activeAssignments) {
      const entry = map.get(a.staffId) ?? { subjects: new Set<string>(), classes: new Set<string>() }
      entry.subjects.add(a.subjectId)
      entry.classes.add(a.classId)
      map.set(a.staffId, entry)
    }
    return map
  }, [activeAssignments])

  // --- Class view ---------------------------------------------------------
  const classRows = useMemo(() => {
    const q = classQuery.trim().toLowerCase()
    return allClasses
      .map((cls) => {
        const form = cls.teacherId ? staffById.get(cls.teacherId) : undefined
        const count = new Set(activeAssignments.filter((a) => a.classId === cls.id).map((a) => a.subjectId)).size
        const total = subjectsForLevel(data.subjects, cls.level).length
        return { cls, form, count, total }
      })
      .filter(({ cls, form }) => {
        if (!q) return true
        return `${cls.name} ${cls.level} ${form ? `${form.firstName} ${form.lastName}` : ''}`.toLowerCase().includes(q)
      })
  }, [allClasses, classQuery, staffById, activeAssignments, data.subjects])

  const selectedClass = classById.get(classId)
  const isGradedClass = selectedClass?.level === 'Primary' || selectedClass?.level === 'JHS'
  const selectedFormTeacher = selectedClass?.teacherId ? staffById.get(selectedClass.teacherId) : undefined
  const classSubjects = useMemo(
    () =>
      (selectedClass ? subjectsForLevel(data.subjects, selectedClass.level) : []).map((sub) => ({
        sub,
        allocation: data.assignments.find((a) => a.classId === classId && a.subjectId === sub.id),
      })),
    [data.subjects, data.assignments, classId, selectedClass],
  )
  const classAssigned = classSubjects.filter((r) => r.allocation).length

  const fillRemainingWithFormTeacher = async () => {
    if (!selectedClass?.teacherId) return
    let count = 0
    for (const { sub, allocation } of classSubjects) {
      if (allocation) continue
      if (!(await setSubjectTeacher(selectedClass.id, sub.id, selectedClass.teacherId))) {
        if (!count) return
        break
      }
      count += 1
    }
    setToast(
      count
        ? `${count} subject${count === 1 ? '' : 's'} assigned to ${teacherName(selectedClass.teacherId)}`
        : 'Every subject already has a teacher',
    )
  }

  // --- Teacher view -------------------------------------------------------
  const teacherRows = useMemo(() => {
    const q = teacherQuery.trim().toLowerCase()
    return teachers
      .map((teacher) => {
        const load = loadByTeacher.get(teacher.id)
        return {
          teacher,
          subjects: load?.subjects.size ?? 0,
          classes: load?.classes.size ?? 0,
          forms: formClassByTeacher.get(teacher.id) ?? [],
        }
      })
      .filter(({ teacher }) => {
        if (!q) return true
        return `${teacher.firstName} ${teacher.lastName} ${teacher.position} ${teacher.department}`.toLowerCase().includes(q)
      })
  }, [teachers, teacherQuery, loadByTeacher, formClassByTeacher])

  const selectedTeacher = staffById.get(teacherId)
  const teacherAllocations = useMemo(
    () => activeAssignments.filter((a) => a.staffId === teacherId),
    [activeAssignments, teacherId],
  )
  const teacherGroups = useMemo(
    () =>
      data.classes
        .map((cls) => ({ cls, items: teacherAllocations.filter((a) => a.classId === cls.id) }))
        .filter((g) => g.items.length > 0),
    [data.classes, teacherAllocations],
  )
  const teacherFormClasses = formClassByTeacher.get(teacherId) ?? []

  // --- Bulk assignment modal ---------------------------------------------
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkTeacherId, setBulkTeacherId] = useState('')
  const [bulkClassId, setBulkClassId] = useState('')
  const [bulkSubjects, setBulkSubjects] = useState<string[]>([])
  const [bulkFormTeacher, setBulkFormTeacher] = useState(false)

  const bulkClass = classById.get(bulkClassId)
  const bulkAvailableSubjects = useMemo(
    () => (bulkClass ? subjectsForLevel(data.subjects, bulkClass.level) : []),
    [data.subjects, bulkClass],
  )

  const openBulk = (presetTeacherId = '', presetClassId = '') => {
    const nextTeacher = [presetTeacherId, teacherId].find((id) => teachers.some((t) => t.id === id)) ?? teachers[0]?.id ?? ''
    const requestedClass = presetClassId || classId
    const nextClass = gradedClasses.some((c) => c.id === requestedClass)
      ? requestedClass
      : gradedClasses[0]?.id ?? ''
    const nextClassRoom = classById.get(nextClass)
    const subjectIds = new Set(
      nextClassRoom ? subjectsForLevel(data.subjects, nextClassRoom.level).map((s) => s.id) : [],
    )
    setBulkTeacherId(nextTeacher)
    setBulkClassId(nextClass)
    setBulkSubjects(
      data.assignments
        .filter((a) => a.classId === nextClass && a.staffId === nextTeacher && subjectIds.has(a.subjectId))
        .map((a) => a.subjectId),
    )
    setBulkFormTeacher(!!nextClass && nextClassRoom?.teacherId === nextTeacher)
    setBulkOpen(true)
  }

  const changeBulkTeacher = (id: string) => {
    const subjectIds = new Set(bulkAvailableSubjects.map((s) => s.id))
    setBulkTeacherId(id)
    setBulkSubjects(
      data.assignments
        .filter((a) => a.classId === bulkClassId && a.staffId === id && subjectIds.has(a.subjectId))
        .map((a) => a.subjectId),
    )
    setBulkFormTeacher(data.classes.find((c) => c.id === bulkClassId)?.teacherId === id)
  }

  const changeBulkClass = (id: string) => {
    const nextClass = classById.get(id)
    const subjectIds = new Set(nextClass ? subjectsForLevel(data.subjects, nextClass.level).map((s) => s.id) : [])
    setBulkClassId(id)
    setBulkSubjects(
      data.assignments
        .filter((a) => a.classId === id && a.staffId === bulkTeacherId && subjectIds.has(a.subjectId))
        .map((a) => a.subjectId),
    )
    setBulkFormTeacher(nextClass?.teacherId === bulkTeacherId)
  }

  const toggleBulkSubject = (id: string) => {
    setBulkSubjects((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const saveBulk = async () => {
    if (!bulkTeacherId || !bulkClassId) return
    const currentFormTeacher = data.classes.find((c) => c.id === bulkClassId)?.teacherId
    if (bulkFormTeacher) {
      if (!(await assignClassTeacher(bulkClassId, bulkTeacherId))) return
    } else if (currentFormTeacher === bulkTeacherId) {
      if (!(await assignClassTeacher(bulkClassId, ''))) return
    }

    for (const sub of bulkAvailableSubjects) {
      const existing = data.assignments.find((a) => a.classId === bulkClassId && a.subjectId === sub.id)
      const checked = bulkSubjects.includes(sub.id)
      if (checked && existing?.staffId !== bulkTeacherId) {
        if (!(await setSubjectTeacher(bulkClassId, sub.id, bulkTeacherId))) return
      } else if (!checked && existing?.staffId === bulkTeacherId) {
        if (!(await setSubjectTeacher(bulkClassId, sub.id, ''))) return
      }
    }

    const className = classById.get(bulkClassId)?.name ?? 'class'
    setBulkOpen(false)
    setToast(`${teacherName(bulkTeacherId)} updated for ${className}`)
  }

  return (
    <>
      <PageHeader
        title="Class & subject allocations"
        description={`${data.school.academicYear} · ${data.school.currentTerm} · form teachers and subject teachers`}
        actions={
          <>
            <Link href="/subjects">
              <Button variant="secondary">
                <BookOpen className="h-4 w-4" /> Manage subjects
              </Button>
            </Link>
            {canAssign && (
              <Button onClick={() => openBulk()}>
                <Plus className="h-4 w-4" /> Assign teacher
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Form teachers"
          value={`${formTeachers}/${allClasses.length}`}
          hint="All classes with a form teacher"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Subject coverage"
          value={`${slotFilled}/${slotTotal}`}
          hint={`${Math.round((slotFilled / Math.max(slotTotal, 1)) * 100)}% of subject slots filled`}
          icon={<BookOpen className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Teachers deployed"
          value={deployed}
          hint={`${teachers.length} teaching staff available`}
          icon={<GraduationCap className="h-5 w-5" />}
        />
        <StatCard
          label="Unassigned slots"
          value={unfilled}
          hint="Subjects waiting for a teacher"
          icon={<BookOpen className="h-5 w-5" />}
          tone={unfilled > 0 ? 'amber' : 'green'}
        />
      </div>

      <div className="mb-5">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            ['class', 'By class'],
            ['teacher', 'By teacher'],
          ]}
        />
      </div>

      {view === 'class' && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="self-start overflow-hidden lg:sticky lg:top-6">
            <CardHeader title="Classes" description={`${allClasses.length} classes · ${gradedClasses.length} with subjects`} />
            <div className="px-4 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  className="input pl-9"
                  placeholder="Search class or form teacher…"
                  value={classQuery}
                  onChange={(e) => setClassQuery(e.target.value)}
                />
              </div>
            </div>
            <ul className="max-h-[560px] divide-y divide-ink-100 overflow-y-auto">
              {classRows.map(({ cls, form, count, total }) => {
                const active = cls.id === classId
                const graded = cls.level === 'Primary' || cls.level === 'JHS'
                const complete = graded && total > 0 && count === total
                return (
                  <li key={cls.id}>
                    <button
                      type="button"
                      onClick={() => setClassId(cls.id)}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-3 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400',
                        active ? 'bg-gold-400/10' : 'hover:bg-ink-50',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ring-1 ring-inset',
                          active
                            ? 'bg-gold-400/20 text-gold-300 ring-gold-400/30'
                            : 'bg-ink-100 text-ink-600 ring-ink-200',
                        )}
                      >
                        {cls.name.replace(/[^0-9]/g, '') || cls.name.slice(0, 2)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-ink-950">{cls.name}</span>
                          <span className="shrink-0 text-[11px] text-ink-500">{cls.level}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-ink-500">
                          {form ? `${form.firstName} ${form.lastName}` : 'No form teacher'}
                          {graded ? ` · ${count}/${total} subjects` : ' · class teacher led'}
                        </span>
                      </span>
                      {complete ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="All subjects covered" />
                      ) : graded ? (
                        <span className="shrink-0 text-[11px] font-bold tabular-nums text-ink-500">
                          {count}/{total}
                        </span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
              {classRows.length === 0 && <li className="px-4 py-6 text-sm text-ink-500">No classes match.</li>}
            </ul>
          </Card>

          <div className="space-y-6">
            {selectedClass ? (
              <>
                <Card>
                  <CardHeader
                    title={`${selectedClass.name} · form teacher`}
                    description="Takes the register, reviews report cards and sees this class in the student directory."
                    action={
                      selectedFormTeacher ? null : <Badge tone="amber" dot>Needs a form teacher</Badge>
                    }
                  />
                  <div className="flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:items-end">
                    {!canAssign && (
                      <p className="text-sm text-ink-800">
                        <span className="font-semibold text-ink-950">Form teacher. </span>
                        {selectedFormTeacher ? `${selectedFormTeacher.firstName} ${selectedFormTeacher.lastName}` : 'Unassigned'}
                        <span className="mt-1 block text-xs text-ink-500">The headteacher assigns teachers.</span>
                      </p>
                    )}
                    {canAssign && <Field label="Form teacher" className="sm:w-72">
                      <select
                        className="input"
                        value={selectedClass.teacherId ?? ''}
                        data-write
                        disabled={saving}
                        onChange={(e) => {
                          const id = e.target.value
                          void saveThen(
                            () => assignClassTeacher(selectedClass.id, id),
                            id ? `${teacherName(id)} is now form teacher of ${selectedClass.name}` : `Form teacher removed for ${selectedClass.name}`,
                          )
                        }}
                      >
                        <option value="">Unassigned</option>
                        <LeftOption member={selectedFormTeacher} />
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.firstName} {t.lastName} · {t.position}
                          </option>
                        ))}
                      </select>
                    </Field>}
                    {canAssign && isGradedClass && (
                      <Button
                        variant="secondary"
                        write
                        onClick={fillRemainingWithFormTeacher}
                        disabled={!selectedFormTeacher || hasLeft(selectedFormTeacher) || classAssigned === classSubjects.length}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Fill remaining with form teacher
                      </Button>
                    )}
                  </div>
                  {selectedFormTeacher && hasLeft(selectedFormTeacher) && (
                    <p className="border-t border-ink-200 bg-amber-50 px-5 py-3 text-xs text-amber-800">
                      {selectedFormTeacher.firstName} {selectedFormTeacher.lastName} has left the school. Choose a new form teacher.
                    </p>
                  )}
                  {selectedFormTeacher && !hasLeft(selectedFormTeacher) && (
                    <p className="flex items-center gap-2 border-t border-ink-200 bg-ink-50 px-5 py-3 text-xs text-ink-600">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      {selectedFormTeacher.firstName} {selectedFormTeacher.lastName} can see this class’s students, attendance and report cards even without a subject allocation.
                    </p>
                  )}
                </Card>

                {isGradedClass ? (
                  <Card>
                    <CardHeader
                      title="Subject teachers"
                      description={`${classAssigned} of ${classSubjects.length} subjects covered`}
                    action={
                      canAssign ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openBulk(selectedClass.teacherId, selectedClass.id)}
                        >
                          <Plus className="h-3.5 w-3.5" /> Bulk assign
                        </Button>
                      ) : undefined
                    }
                  />
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-ink-100">
                      <thead className="bg-ink-50">
                        <tr>
                          <th className="th">Subject</th>
                          <th className="th hidden sm:table-cell">Code</th>
                          <th className="th">Teacher</th>
                          <th className="th">Status</th>
                          <th className="th text-right">Clear</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100">
                        {classSubjects.map(({ sub, allocation }) => (
                          <tr key={sub.id} className={allocation ? 'hover:bg-ink-50' : 'bg-amber-50/30'}>
                            <td className="td font-medium text-ink-950">{sub.name}</td>
                            <td className="td hidden font-mono text-xs text-ink-500 sm:table-cell">{sub.code}</td>
                            <td className="td">
                              {!canAssign ? (
                                <span className="text-sm text-ink-800">
                                  {allocation ? teacherName(allocation.staffId) : 'Unassigned'}
                                </span>
                              ) : (
                              <select
                                className="input w-full max-w-[260px] py-2 text-sm"
                                value={allocation?.staffId ?? ''}
                                data-write
                                disabled={saving}
                                onChange={(e) => {
                                  const id = e.target.value
                                  void saveThen(
                                    () => setSubjectTeacher(selectedClass.id, sub.id, id),
                                    id ? `${sub.name}: ${teacherName(id)}` : `${sub.name} teacher cleared`,
                                  )
                                }}
                                aria-label={`Teacher for ${sub.name}`}
                              >
                                <option value="">Unassigned</option>
                                <LeftOption member={allocation ? staffById.get(allocation.staffId) : undefined} />
                                {teachers.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.firstName} {t.lastName}
                                  </option>
                                ))}
                              </select>
                              )}
                            </td>
                            <td className="td">
                              {allocation && !hasLeft(staffById.get(allocation.staffId) ?? { status: 'active' }) ? <span className="text-sm text-ink-600">Assigned</span> : allocation ? <Badge tone="red">Left</Badge> : <Badge tone="amber">Unassigned</Badge>}
                            </td>
                            <td className="td text-right">
                              {canAssign && allocation && (
                                <button
                                  type="button"
                                  data-write
                                  disabled={saving}
                                  onClick={() => void saveThen(() => setSubjectTeacher(selectedClass.id, sub.id, ''), `${sub.name} teacher cleared`)}
                                  className="rounded-lg p-1.5 text-ink-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                  aria-label={`Clear teacher for ${sub.name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </Card>
                ) : (
                  <Card>
                    <EmptyState
                      icon={<BookOpen className="h-6 w-6" />}
                      title="Class teacher led"
                      description="Pre-school and Kindergarten classes are managed by their form teacher. Subject allocations apply to Primary and JHS classes."
                    />
                  </Card>
                )}
              </>
            ) : (
              <Card>
                <EmptyState icon={<BookOpen className="h-6 w-6" />} title="No classes available" />
              </Card>
            )}
          </div>
        </div>
      )}

      {view === 'teacher' && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="self-start overflow-hidden lg:sticky lg:top-6">
            <CardHeader title="Teaching staff" description={`${teachers.length} teachers available`} />
            <div className="px-4 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  className="input pl-9"
                  placeholder="Search name, role or department…"
                  value={teacherQuery}
                  onChange={(e) => setTeacherQuery(e.target.value)}
                />
              </div>
            </div>
            <ul className="max-h-[560px] divide-y divide-ink-100 overflow-y-auto">
              {teacherRows.map(({ teacher, subjects, forms }) => {
                const active = teacher.id === teacherId
                return (
                  <li key={teacher.id}>
                    <button
                      type="button"
                      onClick={() => setTeacherId(teacher.id)}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-3 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400',
                        active ? 'bg-gold-400/10' : 'hover:bg-ink-50',
                      )}
                    >
                      <Avatar first={teacher.firstName} last={teacher.lastName} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink-950">
                          {teacher.firstName} {teacher.lastName}
                        </span>
                        <span className="block truncate text-xs text-ink-500">
                          {teacher.position} · {subjects} subject{subjects === 1 ? '' : 's'}
                        </span>
                      </span>
                      {forms.length > 0 && (
                        <Badge tone="green" className="!px-1.5 !py-0 !text-[10px]">
                          Form
                        </Badge>
                      )}
                    </button>
                  </li>
                )
              })}
              {teacherRows.length === 0 && <li className="px-4 py-6 text-sm text-ink-500">No teachers match.</li>}
            </ul>
          </Card>

          <div className="space-y-6">
            {selectedTeacher ? (
              <>
                <Card>
                  <div className="flex flex-wrap items-start gap-4 p-5">
                    <Avatar first={selectedTeacher.firstName} last={selectedTeacher.lastName} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold tracking-tight text-ink-950">
                          {selectedTeacher.firstName} {selectedTeacher.lastName}
                        </h2>
                        <Badge tone="blue">{selectedTeacher.position}</Badge>
                        <Badge>{selectedTeacher.department}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-ink-500">
                        {selectedTeacher.staffId} · {teacherAllocations.length} subject allocation
                        {teacherAllocations.length === 1 ? '' : 's'} across {teacherGroups.length} class
                        {teacherGroups.length === 1 ? '' : 'es'}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {teacherFormClasses.map((c) => (
                          <Badge key={c.id} tone="green">
                            Form teacher · {c.name}
                          </Badge>
                        ))}
                        {teacherFormClasses.length === 0 && <Badge tone="gray">Not a form teacher</Badge>}
                      </div>
                    </div>
                    {canAssign && (
                      <Button size="sm" onClick={() => openBulk(selectedTeacher.id)}>
                        <Plus className="h-3.5 w-3.5" /> Assign class
                      </Button>
                    )}
                  </div>
                </Card>

                {teacherGroups.length === 0 ? (
                  <Card>
                    <EmptyState
                      icon={<BookOpen className="h-6 w-6" />}
                      title="No subject allocations"
                      description={canAssign ? 'Use Assign class to add this teacher to a class and choose their subjects.' : 'The headteacher assigns teachers to classes.'}
                    />
                  </Card>
                ) : (
                  teacherGroups.map(({ cls, items }) => {
                    const total = subjectsForLevel(data.subjects, cls.level).length
                    return (
                      <Card key={cls.id}>
                        <CardHeader
                          title={cls.name}
                          description={`${items.length} of ${total} subjects`}
                          action={
                            <div className="flex items-center gap-2">
                              {cls.teacherId === selectedTeacher.id && (
                                <Badge tone="green" dot>
                                  Form teacher
                                </Badge>
                              )}
                              {canAssign && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openBulk(selectedTeacher.id, cls.id)}
                                >
                                  <Plus className="h-3.5 w-3.5" /> Edit subjects
                                </Button>
                              )}
                            </div>
                          }
                        />
                        <div className="flex flex-wrap gap-2 px-5 pb-5">
                          {items.map((a) => {
                            const sub = subjectById.get(a.subjectId)
                            return (
                              <span
                                key={a.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-ink-50 py-1 pl-2.5 pr-1.5 text-sm text-ink-800"
                              >
                                {sub?.name ?? a.subjectId}
                                {canAssign && (
                                  <button
                                    type="button"
                                    data-write
                                    disabled={saving}
                                    onClick={() => void saveThen(() => removeAssignment(a.id), `${sub?.name ?? 'Subject'} removed from ${cls.name}`)}
                                    className="rounded-md p-0.5 text-ink-400 transition hover:bg-red-50 hover:text-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                    aria-label={`Remove ${sub?.name ?? 'subject'} from ${cls.name}`}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </span>
                            )
                          })}
                          {canAssign && items.length < total && (
                            <button
                              type="button"
                              onClick={() => openBulk(selectedTeacher.id, cls.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-ink-300 px-2.5 py-1 text-sm text-ink-500 transition hover:border-gold-400/50 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                            >
                              <Plus className="h-3.5 w-3.5" /> Add
                            </button>
                          )}
                        </div>
                      </Card>
                    )
                  })
                )}
              </>
            ) : (
              <Card>
                <EmptyState icon={<Users className="h-6 w-6" />} title="No teachers available" />
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Assign teacher to a class"
        description="Choose the teacher, class and subjects. Changes are saved together."
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveBulk} write disabled={!bulkTeacherId || !bulkClassId}>
              <CheckCircle2 className="h-4 w-4" /> Save assignments
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Teacher">
              <select className="input" value={bulkTeacherId} onChange={(e) => changeBulkTeacher(e.target.value)}>
                <option value="">Choose a teacher…</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.firstName} {t.lastName} · {t.position}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Class">
              <select className="input" value={bulkClassId} onChange={(e) => changeBulkClass(e.target.value)}>
                <option value="">Choose a class…</option>
                {gradedClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 bg-ink-50 p-3 transition hover:border-ink-400">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-electric-500"
              checked={bulkFormTeacher}
              onChange={(e) => setBulkFormTeacher(e.target.checked)}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink-900">Also assign as form teacher</span>
              <span className="mt-0.5 block text-xs text-ink-500">
                Grants access to this class’s student directory, attendance register and report cards.
              </span>
            </span>
          </label>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-600">
                Subjects · {bulkSubjects.length} of {bulkAvailableSubjects.length} selected
              </p>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setBulkSubjects(bulkAvailableSubjects.map((s) => s.id))}
                  className="text-gold-300 transition hover:text-gold-400"
                >
                  Select all
                </button>
                <span className="text-ink-400">·</span>
                <button
                  type="button"
                  onClick={() => setBulkSubjects([])}
                  className="text-ink-500 transition hover:text-ink-900"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {bulkAvailableSubjects.map((sub) => {
                const owner = data.assignments.find((a) => a.classId === bulkClassId && a.subjectId === sub.id)
                const checked = bulkSubjects.includes(sub.id)
                return (
                  <label
                    key={sub.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition duration-200',
                      checked
                        ? 'border-gold-400/50 bg-gold-400/10'
                        : 'border-ink-200 bg-ink-50 hover:border-ink-400',
                    )}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-electric-500"
                      checked={checked}
                      onChange={() => toggleBulkSubject(sub.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink-900">{sub.name}</span>
                      <span className="mt-0.5 block text-xs text-ink-500">
                        {owner
                          ? owner.staffId === bulkTeacherId
                            ? 'Currently assigned to this teacher'
                            : `Currently ${teacherName(owner.staffId)}`
                          : 'Unassigned'}
                      </span>
                    </span>
                    <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-500">
                      {sub.code}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>

          <p className="flex items-start gap-2 rounded-xl border border-gold-400/25 bg-gold-400/10 px-3 py-2.5 text-xs text-ink-700">
            <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
            Selecting a subject reassigns it from any other teacher. Subjects you uncheck are removed only from the selected
            teacher.
          </p>
        </div>
      </Modal>

      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
