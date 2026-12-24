'use client'

import { CalendarDays, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSetup, useStaffList } from '@/components/classroom/use-setup'
import { TimetableGrid } from '@/components/timetable/grid'
import { EntryDialog, type Draft } from '@/components/timetable/entry-dialog'
import type { Entry } from '@/components/timetable/shared'
import { Button, Card, EmptyState, ErrorNote, Loading, PageHeader, Tabs, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import { useApi } from '@/lib/use-api'

type View = 'mine' | 'class' | 'teacher'

export default function TimetablePage() {
  const { user } = useStore()
  const manage = user?.role === 'proprietor' || user?.role === 'headteacher'
  const setup = useSetup()
  const staff = useStaffList(manage)
  const [view, setView] = useState<View>(user?.role === 'teacher' ? 'mine' : 'class')
  const [termId, setTermId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [teacherId, setTeacherId] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const currentTermId = setup.current?.term?.id
  useEffect(() => {
    if (!termId && currentTermId) setTermId(String(currentTermId))
  }, [currentTermId, termId])

  useEffect(() => {
    if (!sectionId && setup.sections.length) setSectionId(String(setup.sections[0].id))
  }, [setup.sections, sectionId])

  const teachers = useMemo(() => staff.data ?? [], [staff.data])
  useEffect(() => {
    if (!teacherId && teachers.length) setTeacherId(String(teachers[0].id))
  }, [teachers, teacherId])

  const path = !termId ? null : view === 'mine' ? '/timetable/me' : view === 'class' ? (sectionId ? `/timetable/class/${sectionId}` : null) : teacherId ? `/timetable/teacher/${teacherId}` : null
  const entries = useApi<Entry[]>(path, { term_id: termId })

  const tabs = useMemo(() => {
    const list: { key: View; label: string }[] = []
    if (user?.role === 'teacher') list.push({ key: 'mine', label: 'My timetable' })
    list.push({ key: 'class', label: 'By class' })
    if (manage) list.push({ key: 'teacher', label: 'By teacher' })
    return list
  }, [user?.role, manage])

  const teacherName = (id: number | null) => teachers.find((t) => t.id === id)?.full_name ?? ''
  const subjectName = (e: Entry) => setup.subjectMap.get(e.subject_id)?.name ?? 'Subject'
  const sectionName = (e: Entry) => setup.sectionMap.get(e.section_id)?.full_name ?? ''

  const title = (e: Entry) => subjectName(e)
  const subtitle = (e: Entry) => (view === 'class' ? (e.teacher_id === null ? 'No teacher' : teacherName(e.teacher_id)) : sectionName(e))

  const addDraft: Draft = {
    entry: null,
    sectionId: view === 'class' && sectionId ? Number(sectionId) : undefined,
    teacherId: view === 'teacher' && teacherId ? Number(teacherId) : undefined,
  }

  if (setup.loading && !setup.terms.length) return <Loading rows={5} />
  if (setup.error) return <ErrorNote message={setup.error} onRetry={setup.reload} />

  return (
    <>
      <PageHeader
        title="Timetable"
        actions={
          manage && (
            <Button onClick={() => setDraft(addDraft)}>
              <Plus className="h-4 w-4" /> Add period
            </Button>
          )
        }
      />

      <Tabs value={view} onChange={setView} tabs={tabs} label="Timetable view" />
      <Card className="mt-5">
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-[200px_240px]">
          <label>
            <span className="sr-only">Term</span>
            <select className="input" value={termId} onChange={(e) => setTermId(e.target.value)}>
              {setup.terms.map((t) => (
                <option key={t.id} value={t.id}>{t.name}{t.is_current ? ' (current)' : ''}</option>
              ))}
            </select>
          </label>
          {view === 'class' && (
            <label>
              <span className="sr-only">Class</span>
              <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                {setup.sections.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name}</option>
                ))}
              </select>
            </label>
          )}
          {view === 'teacher' && (
            <label>
              <span className="sr-only">Teacher</span>
              <select className="input" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.full_name}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {entries.error ? (
          <div className="p-4 pt-0"><ErrorNote message={entries.error} onRetry={() => void entries.reload()} /></div>
        ) : entries.loading && !entries.data ? (
          <Loading rows={4} />
        ) : !entries.data || entries.data.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-6 w-6" />}
            title="No periods yet"
            action={manage ? <Button variant="secondary" onClick={() => setDraft(addDraft)}>Add period</Button> : undefined}
          />
        ) : (
          <TimetableGrid entries={entries.data} title={title} subtitle={subtitle} onPick={manage ? (e) => setDraft({ entry: e }) : undefined} />
        )}
      </Card>

      <EntryDialog
        draft={draft}
        termId={Number(termId)}
        sections={setup.sections}
        subjects={setup.subjects}
        teachers={teachers}
        onClose={() => setDraft(null)}
        onSaved={(message) => {
          setDraft(null)
          setToast(message)
          void entries.reload()
        }}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
