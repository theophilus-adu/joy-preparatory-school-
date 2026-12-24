'use client'

import { Download, Plus, Search, Users, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { ClassIdCards } from '@/components/student-extras'
import { StudentFormModal } from '@/components/student-form'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, Toast } from '@/components/ui'
import { canViewClass, hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import { ageFrom, downloadCSV } from '@/lib/utils'

const PAGE_SIZE = 20

export default function StudentsPage() {
  const router = useRouter()
  const { data, user, addStudent } = useStore()
  const [query, setQuery] = useState('')
  const [classId, setClassId] = useState('')
  const [gender, setGender] = useState('')
  const [status, setStatus] = useState('active')
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const canEdit = hasPermission(user, 'student.manage')
  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes])
  const scopedStudents = useMemo(
    () => data.students.filter((s) => canViewClass(user, data, s.classId)),
    [data, user],
  )
  const scopedClasses = useMemo(
    () => data.classes.filter((c) => canViewClass(user, data, c.id)),
    [data, user],
  )

  // Read ?new, ?class and ?q (the top-bar search) whenever the URL changes.
  const searchParams = useSearchParams()
  useEffect(() => {
    if (searchParams.get('new') === '1' && canEdit) setAdding(true)
    if (searchParams.get('class')) setClassId(searchParams.get('class')!)
    if (searchParams.get('q') !== null) {
      setQuery(searchParams.get('q')!)
      setStatus('')
    }
  }, [searchParams, canEdit])

  useEffect(() => {
    if (classId && !scopedClasses.some((c) => c.id === classId)) setClassId('')
  }, [classId, scopedClasses])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopedStudents
      .filter((s) => (!classId || s.classId === classId) && (!gender || s.gender === gender) && (!status || s.status === status))
      .filter((s) => !q || `${s.firstName} ${s.lastName} ${s.studentId} ${s.guardianName} ${s.guardianPhone}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const ca = data.classes.findIndex((c) => c.id === a.classId)
        const cb = data.classes.findIndex((c) => c.id === b.classId)
        return ca - cb || a.lastName.localeCompare(b.lastName)
      })
  }, [scopedStudents, data.classes, query, classId, gender, status])

  useEffect(() => setPage(0), [query, classId, gender, status])

  const filtersActive = !!(query || classId || gender || status !== 'active')
  const clearFilters = () => {
    setQuery('')
    setClassId('')
    setGender('')
    setStatus('active')
    if (searchParams.toString()) router.replace('/students')
  }

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  // Exports are masked by role: teachers never receive guardian contact details.
  const exportCSV = () => {
    const teacher = user?.role === 'teacher'
    const headteacher = user?.role === 'headteacher'
    const header = teacher
      ? ['Student ID', 'First name', 'Surname', 'Gender', 'Class']
      : headteacher
        ? ['Student ID', 'First name', 'Surname', 'Gender', 'Date of birth', 'Class', 'House', 'Guardian', 'Guardian phone']
        : ['Student ID', 'First name', 'Surname', 'Gender', 'Date of birth', 'Class', 'House', 'Guardian', 'Guardian phone', 'Address', 'Status']
    const rows = filtered.map((s) => {
      const base = [s.studentId, s.firstName, s.lastName, s.gender]
      const academic = [s.dob, classById.get(s.classId)?.name ?? '']
      const contact = [s.house, s.guardianName, s.guardianPhone]
      return teacher ? [...base, classById.get(s.classId)?.name ?? ''] : headteacher ? [...base, ...academic, ...contact] : [...base, ...academic, ...contact, s.address, s.status]
    })
    downloadCSV('students.csv', [header, ...rows])
  }

  return (
    <>
      <PageHeader
        title="Students"
        description={`${scopedStudents.filter((s) => s.status === 'active').length} active students${user?.role === 'teacher' ? ' in your assigned classes' : ''}`}
        actions={
          <>
            {(user?.role === 'proprietor' || user?.role === 'headteacher') && <ClassIdCards />}
            <Button variant="secondary" onClick={exportCSV}>
              <Download className="h-4 w-4" /> Export
            </Button>
            {canEdit && (
              <Button onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4" /> Admit student
              </Button>
            )}
          </>
        }
      />

      <Card>
        <div className="grid grid-cols-2 gap-3 border-b border-ink-100 p-3 sm:grid-cols-3 sm:p-4 lg:grid-cols-[1fr_auto_auto_auto]">
          <div className="relative col-span-2 sm:col-span-3 lg:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9 pr-9"
              placeholder={user?.role === 'teacher' ? 'Search name or student ID' : 'Search name, ID or guardian'}
              aria-label="Search students"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-950"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <select className="input lg:w-40" aria-label="Filter by class" value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All classes</option>
            {scopedClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select className="input lg:w-32" aria-label="Filter by gender" value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">All genders</option>
            <option>Female</option>
            <option>Male</option>
          </select>
          <select className="input col-span-2 sm:col-span-1 lg:w-32" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
            <option value="">Active and inactive</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No students found"
            description={filtersActive ? 'No one matches your search and filters.' : 'No students have been added yet.'}
            action={
              filtersActive ? (
                <Button variant="secondary" onClick={clearFilters}>
                  <X className="h-4 w-4" /> Clear search and filters
                </Button>
              ) : canEdit ? (
                <Button onClick={() => setAdding(true)}>
                  <Plus className="h-4 w-4" /> Admit student
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Student</th>
                    <th className="th hidden sm:table-cell">Class</th>
                    <th className="th hidden w-20 text-right md:table-cell">Age</th>
                    <th className="th hidden lg:table-cell">House</th>
                    {user?.role !== 'teacher' && <th className="th hidden md:table-cell">Guardian</th>}
                    {status !== 'active' && <th className="th">Status</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {visible.map((s) => (
                    <tr key={s.id} className="cursor-pointer hover:bg-ink-50" onClick={() => router.push(`/students/${s.id}`)}>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <Avatar first={s.firstName} last={s.lastName} size="sm" />
                          <div className="min-w-0">
                            <Link href={`/students/${s.id}`} className="-my-2 inline-flex min-h-10 items-center font-medium text-ink-950 hover:underline hover:decoration-gold-400 hover:decoration-2 hover:underline-offset-4" onClick={(e) => e.stopPropagation()}>
                              {s.firstName} {s.lastName}
                            </Link>
                            <p className="text-xs text-ink-500">{s.studentId}<span className="sm:hidden"> · {classById.get(s.classId)?.name}</span></p>
                          </div>
                        </div>
                      </td>
                      <td className="td hidden sm:table-cell">{classById.get(s.classId)?.name}</td>
                      <td className="td hidden text-right tabular-nums md:table-cell">{ageFrom(s.dob)}</td>
                      <td className="td hidden lg:table-cell">{s.house}</td>
                      {user?.role !== 'teacher' && (
                        <td className="td hidden md:table-cell">
                          <p>{s.guardianName}</p>
                          <p className="text-xs text-ink-500">{s.guardianPhone}</p>
                        </td>
                      )}
                      {status !== 'active' && (
                        <td className="td">
                          <Badge tone={s.status === 'active' ? 'green' : 'gray'}>{s.status === 'active' ? 'Active' : 'Inactive'}</Badge>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 px-4 py-3 text-sm text-ink-500">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
                </span>
                {filtersActive && (
                  <button type="button" onClick={clearFilters} className="font-medium text-gold-600 hover:text-gold-700">
                    Clear filters
                  </button>
                )}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {adding && (
        <StudentFormModal
          open
          title="Admit a new student"
          onClose={() => setAdding(false)}
          onSubmit={async (draft, key) => {
            const s = await addStudent(draft, key)
            if (!s) return
            setAdding(false)
            setToast(`${s.firstName} ${s.lastName} admitted as ${s.studentId}`)
          }}
        />
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
