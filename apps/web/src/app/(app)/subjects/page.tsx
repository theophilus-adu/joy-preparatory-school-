'use client'

import {
  Archive,
  ArchiveRestore,
  BookOpen,
  BookPlus,
  CheckCircle2,
  Layers,
  Pencil,
  Search,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  Segmented,
  StatCard,
  Toast,
} from '@/components/ui'
import { useStore } from '@/lib/store'
import type { Subject, SubjectLevel } from '@/lib/types'
import { cn } from '@/lib/utils'

const LEVELS: { value: SubjectLevel; label: string; hint: string }[] = [
  { value: 'Primary', label: 'Primary', hint: 'Basic 1 – Basic 6' },
  { value: 'JHS', label: 'JHS', hint: 'JHS 1 – JHS 3' },
]

type Filter = 'offered' | 'default' | 'custom' | 'archived'

type Draft = {
  name: string
  code: string
  levels: SubjectLevel[]
  description: string
  active: boolean
}

const emptyDraft = (): Draft => ({
  name: '',
  code: '',
  levels: ['Primary', 'JHS'],
  description: '',
  active: true,
})

export default function SubjectsPage() {
  const { data, addSubject, updateSubject } = useStore()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('offered')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Subject | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [error, setError] = useState('')
  const [archiveTarget, setArchiveTarget] = useState<Subject | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const offered = useMemo(() => data.subjects.filter((s) => s.active), [data.subjects])
  const archived = useMemo(() => data.subjects.filter((s) => !s.active), [data.subjects])
  const defaultOffered = offered.filter((s) => s.isDefault).length
  const customOffered = offered.length - defaultOffered

  const allocationStats = useMemo(() => {
    let slots = 0
    let filled = 0
    for (const subject of offered) {
      const classes = data.classes.filter(
        (c) => (c.level === 'Primary' || c.level === 'JHS') && subject.levels.includes(c.level),
      )
      slots += classes.length
      const ids = new Set(classes.map((c) => c.id))
      filled += new Set(
        data.assignments
          .filter((a) => a.subjectId === subject.id && ids.has(a.classId))
          .map((a) => a.classId),
      ).size
    }
    return { slots, filled }
  }, [offered, data.classes, data.assignments])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return data.subjects
      .filter((s) => {
        if (filter === 'archived') return !s.active
        if (filter === 'default') return s.active && s.isDefault
        if (filter === 'custom') return s.active && !s.isDefault
        return s.active
      })
      .filter((s) => {
        if (!q) return true
        return `${s.name} ${s.code} ${s.description ?? ''}`.toLowerCase().includes(q)
      })
      .map((subject) => {
        const classes = data.classes.filter(
          (c) => (c.level === 'Primary' || c.level === 'JHS') && subject.levels.includes(c.level),
        )
        const assigned = new Set(
          data.assignments
            .filter((a) => a.subjectId === subject.id && classes.some((c) => c.id === a.classId))
            .map((a) => a.classId),
        ).size
        return { subject, classCount: classes.length, assigned }
      })
      .sort((a, b) => a.subject.name.localeCompare(b.subject.name))
  }, [data.subjects, data.classes, data.assignments, filter, query])

  const openCreate = () => {
    setEditing(null)
    setDraft(emptyDraft())
    setError('')
    setModalOpen(true)
  }

  const openEdit = (subject: Subject) => {
    setEditing(subject)
    setDraft({
      name: subject.name,
      code: subject.code,
      levels: subject.levels.filter((level): level is SubjectLevel => level === 'Primary' || level === 'JHS'),
      description: subject.description ?? '',
      active: subject.active,
    })
    setError('')
    setModalOpen(true)
  }

  const changeDraft = (patch: Partial<Draft>) => {
    setDraft((previous) => ({ ...previous, ...patch }))
    if (error) setError('')
  }

  const toggleLevel = (level: SubjectLevel) => {
    setDraft((previous) => ({
      ...previous,
      levels: previous.levels.includes(level)
        ? previous.levels.filter((l) => l !== level)
        : [...previous.levels, level],
    }))
    if (error) setError('')
  }

  const validate = () => {
    const name = draft.name.trim().replace(/\s+/g, ' ')
    const code = draft.code.trim().toUpperCase()
    if (name.length < 2) return 'Enter a subject name with at least 2 characters.'
    if (!/^[A-Z0-9]{2,6}$/.test(code)) return 'Use a 2–6 character code such as CTE or BUS.'
    if (!draft.levels.length) return 'Choose at least one class level.'
    const duplicate = data.subjects.find(
      (s) =>
        s.id !== editing?.id &&
        (s.name.toLowerCase() === name.toLowerCase() || s.code.toUpperCase() === code),
    )
    if (duplicate) {
      return duplicate.name.toLowerCase() === name.toLowerCase()
        ? `${duplicate.name} already exists in the curriculum.`
        : `The code ${code} is already used by ${duplicate.name}.`
    }
    return ''
  }

  const save = async () => {
    const message = validate()
    if (message) {
      setError(message)
      return
    }
    const payload = {
      name: draft.name.trim().replace(/\s+/g, ' '),
      code: draft.code.trim().toUpperCase(),
      levels: draft.levels,
      description: draft.description.trim() || undefined,
    }
    if (editing) {
      if (!(await updateSubject(editing.id, { ...payload, active: draft.active }))) return
      setToast(`${payload.name} updated`)
    } else {
      if (!(await addSubject(payload))) return
      setToast(`${payload.name} added · allocate teachers next`)
    }
    setModalOpen(false)
  }

  const archive = async (subject: Subject, active: boolean) => {
    if (!(await updateSubject(subject.id, { active }))) return
    setArchiveTarget(null)
    setToast(active ? `${subject.name} restored to the curriculum` : `${subject.name} archived`)
  }

  const pct = Math.round((allocationStats.filled / Math.max(allocationStats.slots, 1)) * 100)

  return (
    <>
      <PageHeader
        title="Subjects"
        description={`${data.school.academicYear} · start with the GES defaults, then add or edit subjects as your curriculum changes`}
        actions={
          <>
            <Link href="/allocations">
              <Button variant="secondary">
                <Users className="h-4 w-4" /> Allocations
              </Button>
            </Link>
            <Button onClick={openCreate}>
              <BookPlus className="h-4 w-4" /> New subject
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Subjects offered"
          value={offered.length}
          hint={`${defaultOffered} GES · ${customOffered} school-defined`}
          icon={<BookOpen className="h-5 w-5" />}
        />
        <StatCard
          label="Teacher coverage"
          value={`${allocationStats.filled}/${allocationStats.slots}`}
          hint={`${pct}% of class-subject slots allocated`}
          icon={<Layers className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Custom subjects"
          value={customOffered}
          hint="Added alongside the GES curriculum"
          icon={<BookPlus className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Archived"
          value={archived.length}
          hint="History kept, removed from active lists"
          icon={<Archive className="h-5 w-5" />}
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-200 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              className="input pl-9"
              placeholder="Search by subject, code or note…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search subjects"
            />
          </div>
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              ['offered', 'Offered'],
              ['default', 'GES'],
              ['custom', 'Custom'],
              ['archived', 'Archived'],
            ]}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title={query ? 'No subjects match' : filter === 'archived' ? 'Nothing archived' : 'No subjects here yet'}
            description={
              query
                ? 'Try a different subject name or code.'
                : filter === 'archived'
                  ? 'Archived subjects appear here and can be restored at any time.'
                  : 'Create a subject to add it to the curriculum.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-ink-100">
              <thead className="bg-ink-50">
                <tr>
                  <th className="th">Subject</th>
                  <th className="th">Levels</th>
                  <th className="th">Source</th>
                  <th className="th">Teacher coverage</th>
                  <th className="th">Status</th>
                  <th className="th text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map(({ subject, classCount, assigned }) => {
                  const coverage = Math.round((assigned / Math.max(classCount, 1)) * 100)
                  return (
                    <tr key={subject.id} className={cn('transition hover:bg-ink-50/70', !subject.active && 'opacity-80')}>
                      <td className="td whitespace-normal">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-ink-950">{subject.name}</span>
                          <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-600">
                            {subject.code}
                          </span>
                        </div>
                        {subject.description && (
                          <p className="mt-1 max-w-md text-xs leading-relaxed text-ink-500">{subject.description}</p>
                        )}
                      </td>
                      <td className="td">
                        <span className="text-sm text-ink-700">
                          {LEVELS.filter((level) => subject.levels.includes(level.value))
                            .map((level) => level.label)
                            .join(' · ')}
                        </span>
                      </td>
                      <td className="td">
                        {subject.isDefault ? (
                          <span className="text-sm text-ink-600">GES default</span>
                        ) : (
                          <Badge tone="amber">Custom</Badge>
                        )}
                      </td>
                      <td className="td">
                        <div className="flex min-w-[132px] items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-100">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                coverage === 100 ? 'bg-emerald-500' : coverage > 0 ? 'bg-gold-400' : 'bg-ink-300',
                              )}
                              style={{ width: `${coverage}%` }}
                            />
                          </div>
                          <span className="whitespace-nowrap text-xs tabular-nums text-ink-500">
                            {assigned}/{classCount} classes
                          </span>
                        </div>
                      </td>
                      <td className="td">
                        {subject.active ? (
                          <span className="text-sm text-ink-600">Active</span>
                        ) : (
                          <Badge tone="gray">Archived</Badge>
                        )}
                      </td>
                      <td className="td">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(subject)}
                            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                            aria-label={`Edit ${subject.name}`}
                            title="Edit subject"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {subject.active ? (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(subject)}
                              className="rounded-lg p-2 text-ink-500 transition hover:bg-amber-50 hover:text-amber-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                              aria-label={`Archive ${subject.name}`}
                              title="Archive subject"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => archive(subject, true)}
                              className="rounded-lg p-2 text-ink-500 transition hover:bg-emerald-50 hover:text-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                              aria-label={`Restore ${subject.name}`}
                              title="Restore subject"
                            >
                              <ArchiveRestore className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="flex items-start gap-2 border-t border-ink-200 px-5 py-3 text-xs text-ink-500">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          Editing a subject updates its name, code and class levels everywhere. Archiving keeps past scores, marksheets and
          report cards intact while removing it from allocations and grade entry.
        </p>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit subject' : 'New subject'}
        description={
          editing
            ? 'Changes apply to allocations and new marksheets immediately.'
            : 'Add a school subject alongside the GES defaults.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save}>
              <CheckCircle2 className="h-4 w-4" /> {editing ? 'Save changes' : 'Create subject'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
            <Field label="Subject name">
              <input
                className="input"
                value={draft.name}
                onChange={(e) => changeDraft({ name: e.target.value })}
                placeholder="e.g. Business Studies"
                maxLength={60}
              />
            </Field>
            <Field label="Code">
              <input
                className="input font-mono uppercase"
                value={draft.code}
                onChange={(e) => changeDraft({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                placeholder="BUS"
                maxLength={6}
                pattern="[A-Z0-9]{2,6}"
                title="2–6 letters or numbers"
              />
            </Field>
          </div>

          <div>
            <span className="label">Applies to</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {LEVELS.map((level) => {
                const checked = draft.levels.includes(level.value)
                return (
                  <label
                    key={level.value}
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
                      onChange={() => toggleLevel(level.value)}
                    />
                    <span>
                      <span className="block text-sm font-semibold text-ink-900">{level.label}</span>
                      <span className="mt-0.5 block text-xs text-ink-500">{level.hint}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>

          <Field label="Curriculum note (optional)">
            <textarea
              className="input min-h-[80px] resize-y"
              value={draft.description}
              onChange={(e) => changeDraft({ description: e.target.value })}
              placeholder="e.g. Introduced for the 2026/2027 academic year."
              maxLength={180}
            />
          </Field>

          {editing && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 bg-ink-50 p-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-electric-500"
                checked={draft.active}
                onChange={(e) => changeDraft({ active: e.target.checked })}
              />
              <span>
                <span className="block text-sm font-medium text-ink-900">Offer this subject in the current curriculum</span>
                <span className="mt-0.5 block text-xs text-ink-500">
                  Uncheck to archive it. Past scores, marksheets and report cards are retained.
                </span>
              </span>
            </label>
          )}

          <p className="flex items-start gap-2 rounded-xl border border-gold-400/25 bg-gold-400/10 px-3 py-2.5 text-xs text-ink-700">
            <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-300" />
            After saving, open Allocations to assign teachers to this subject in each class.
          </p>
        </div>
      </Modal>

      <Modal
        open={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        title={archiveTarget ? `Archive ${archiveTarget.name}?` : 'Archive subject'}
        description="The subject leaves allocations, grade entry and new marksheets."
        footer={
          <>
            <Button variant="secondary" onClick={() => setArchiveTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => archiveTarget && archive(archiveTarget, false)}>
              <Archive className="h-4 w-4" /> Archive subject
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-600">
          <p>
            Existing scores, marksheets, report cards and audit history stay intact. Teacher allocations are kept so the
            subject can return exactly as it was.
          </p>
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
            You can restore an archived subject at any time from the Archived tab.
          </p>
        </div>
      </Modal>

      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
