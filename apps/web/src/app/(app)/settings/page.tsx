'use client'

import { ArrowRight, Save, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { BackupsPanel } from '@/components/settings/backups-panel'
import { NewYear } from '@/components/settings/new-year'
import { Badge, Button, Card, CardHeader, Field, Modal, PageHeader, Toast, useBusy } from '@/components/ui'
import { useStore } from '@/lib/store'
import { TERMS } from '@/lib/types'
import type { School, Term } from '@/lib/types'
import { gradeBands, isTermLocked, subjectOfferedAt, subjectsForLevel } from '@/lib/utils'

export default function SettingsPage() {
  const { data, user, updateSchool } = useStore()
  const [school, setSchool] = useState<School>(data.school)
  const [calendarTerm, setCalendarTerm] = useState<Term>(data.school.currentTerm)
  const [toast, setToast] = useState<string | null>(null)
  const schoolKey = useMemo(() => JSON.stringify(data.school), [data.school])
  const serverSchool = useMemo(() => JSON.parse(schoolKey) as School, [schoolKey])
  useEffect(() => setSchool(serverSchool), [serverSchool])
  const set = <K extends keyof School>(k: K, v: School[K]) => setSchool((s) => ({ ...s, [k]: v }))

  const gradedClasses = data.classes.filter((c) => c.level === 'Primary' || c.level === 'JHS')
  const subjectSlots = gradedClasses.reduce((count, c) => count + subjectsForLevel(data.subjects, c.level).length, 0)
  const filledSlots = new Set(
    data.assignments
      .filter((a) => {
        const cls = data.classes.find((c) => c.id === a.classId)
        const subject = data.subjects.find((s) => s.id === a.subjectId)
        return !!cls && !!subject && subjectOfferedAt(subject, cls.level)
      })
      .map((a) => `${a.classId}:${a.subjectId}`),
  ).size
  const dates = school.termDates[calendarTerm]
  const termState = data.terms.find((t) => t.term === calendarTerm)
  const locked = isTermLocked(termState?.gradesLocked ?? false, termState?.override)
  const activeSubjects = data.subjects.filter((s) => s.active)
  const customSubjects = activeSubjects.filter((s) => !s.isDefault).length
  const archivedSubjects = data.subjects.length - activeSubjects.length

  const [savingProfile, runProfile] = useBusy()
  const saveProfile = async () => {
    const { payrollBudget, ...profile } = school
    const patch = user?.role === 'proprietor' ? { ...profile, payrollBudget } : profile
    if (await updateSchool(patch)) setToast('School profile saved')
  }
  const jhsBands = gradeBands('JHS', data.gradeScales)
  const basicBands = gradeBands('Primary', data.gradeScales)
  const scales =
    JSON.stringify(jhsBands) === JSON.stringify(basicBands)
      ? [{ name: '', bands: jhsBands }]
      : [
          { name: 'JHS', bands: jhsBands },
          { name: 'Primary', bands: basicBands },
        ]

  const saveCalendar = async () => {
    if (await updateSchool({ termDates: school.termDates })) setToast('Calendar saved')
  }

  return (
    <>
      <PageHeader title="Settings" description="School profile, academic calendar, assessment policy, curriculum and allocations." />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="School profile" description="Shown on report cards and receipts." />
            <form
              className="grid gap-4 p-5 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                void runProfile(saveProfile)
              }}
            >
              <Field label="School name" className="sm:col-span-2">
                <input className="input" value={school.name} onChange={(e) => set('name', e.target.value)} required />
              </Field>
              <Field label="Motto" className="sm:col-span-2">
                <input className="input" value={school.motto} onChange={(e) => set('motto', e.target.value)} />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <input className="input" value={school.address} onChange={(e) => set('address', e.target.value)} />
              </Field>
              <Field label="Phone"><input className="input" value={school.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="Email"><input type="email" className="input" value={school.email} onChange={(e) => set('email', e.target.value)} /></Field>
              <Field label="Academic year">
                <input className="input" value={school.academicYear} readOnly />
              </Field>
              <Field label="Current term">
                <select className="input" value={school.currentTerm} onChange={(e) => set('currentTerm', e.target.value as Term)}>
                  {TERMS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="GES assessment weighting" className="sm:col-span-2">
                <select
                  className="input"
                  value={school.assessmentWeight}
                  onChange={(e) => set('assessmentWeight', Number(e.target.value) as 30 | 40)}
                >
                  <option value={30}>30% SBA (class score) + 70% exam</option>
                  <option value={40}>40% SBA (class score) + 60% exam</option>
                </select>
              </Field>
              <div className="flex justify-end sm:col-span-2">
                <Button type="submit" disabled={savingProfile} write><Save className="h-4 w-4" /> Save changes</Button>
              </div>
            </form>
          </Card>

          {user?.role === 'proprietor' && <NewYear onDone={setToast} />}

          <Card>
            <CardHeader
              title="Academic calendar"
              description="Term dates and examination windows"
              action={<Badge tone={locked ? 'red' : 'green'} dot>{calendarTerm} · {locked ? 'Grades locked' : 'Grades open'}</Badge>}
            />
            <div className="space-y-4 px-5 pb-5">
              <div className="flex flex-wrap items-end gap-4">
                <Field label="Term">
                  <select className="input w-36" value={calendarTerm} onChange={(e) => setCalendarTerm(e.target.value as Term)}>
                    {TERMS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
                <Button onClick={saveCalendar} write><Save className="h-4 w-4" /> Save calendar</Button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Term starts">
                  <input type="date" className="input" value={dates.start} onChange={(e) => {
                    const next = { ...school, termDates: { ...school.termDates, [calendarTerm]: { ...dates, start: e.target.value } } }
                    setSchool(next)
                  }} />
                </Field>
                <Field label="Term ends">
                  <input type="date" className="input" value={dates.end} onChange={(e) => {
                    const next = { ...school, termDates: { ...school.termDates, [calendarTerm]: { ...dates, end: e.target.value } } }
                    setSchool(next)
                  }} />
                </Field>
                <Field label="Exams start">
                  <input type="date" className="input" value={dates.examStart} onChange={(e) => {
                    const next = { ...school, termDates: { ...school.termDates, [calendarTerm]: { ...dates, examStart: e.target.value } } }
                    setSchool(next)
                  }} />
                </Field>
                <Field label="Exams end">
                  <input type="date" className="input" value={dates.examEnd} onChange={(e) => {
                    const next = { ...school, termDates: { ...school.termDates, [calendarTerm]: { ...dates, examEnd: e.target.value } } }
                    setSchool(next)
                  }} />
                </Field>
              </div>
              <p className="flex items-center gap-2 text-xs text-ink-500">
                <ShieldCheck className="h-3.5 w-3.5" /> Term locking is managed on the Approvals page. Only the Proprietor can override it.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Teacher allocations"
              description="Form teachers and subject teachers are managed together on the Allocations page."
              action={
                <Link href="/allocations">
                  <Button size="sm" variant="secondary">
                    Open allocations <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              }
            />
            <div className="grid gap-3 px-5 pb-5 sm:grid-cols-3">
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <p className="text-xs text-ink-500">Form teachers</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink-950">
                  {data.classes.filter((c) => c.teacherId).length}/{data.classes.length}
                </p>
              </div>
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <p className="text-xs text-ink-500">Subject allocations</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink-950">{filledSlots}</p>
              </div>
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-3">
                <p className="text-xs text-ink-500">Unassigned subjects</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-ink-950">{Math.max(0, subjectSlots - filledSlots)}</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Grading scale" description={`Class score (${school.assessmentWeight}) + exam (${100 - school.assessmentWeight})`} />
            {scales.map((scale) => (
              <div key={scale.name}>
                {scale.name && <p className="px-5 pb-1 pt-3 text-xs font-semibold text-ink-500">{scale.name}</p>}
                <table className="min-w-full">
                  <tbody className="divide-y divide-ink-100">
                    {scale.bands.map((g) => (
                      <tr key={g.grade}>
                        <td className="td font-semibold text-ink-950">{g.grade}</td>
                        <td className="td tabular-nums">{g.min}–{g.max}</td>
                        <td className="td">{g.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </Card>

          <Card>
            <CardHeader
              title="Curriculum subjects"
              description={`${activeSubjects.length} offered · ${customSubjects} custom${archivedSubjects ? ` · ${archivedSubjects} archived` : ''}`}
              action={
                <Link href="/subjects">
                  <Button size="sm" variant="secondary">
                    Manage <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              }
            />
            <ul className="divide-y divide-ink-100">
              {activeSubjects.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                  <span className="truncate text-ink-900">{s.name}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-xs text-ink-500">{s.code}</span>
                    {!s.isDefault && (
                      <Badge tone="amber" className="!px-1.5 !py-0 !text-[10px]">
                        Custom
                      </Badge>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {activeSubjects.length > 6 && (
              <p className="border-t border-ink-100 px-5 py-2.5 text-xs text-ink-500">
                +{activeSubjects.length - 6} more subjects
              </p>
            )}
          </Card>
          {user?.role === 'proprietor' && <BackupsPanel />}
        </div>
      </div>

      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
