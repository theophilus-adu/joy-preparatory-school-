'use client'

import { Pencil, Save, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { ClassInsights } from '@/components/insights/types'
import { Badge, Button, EmptyState, Field, Modal } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { useStore } from '@/lib/store'
import type { Student, Term } from '@/lib/types'
import { automaticClassRemark, averageTotal } from '@/lib/utils'

const CONDUCT = ['Excellent', 'Very Good', 'Good', 'Satisfactory', 'Needs improvement']
const ATTITUDE = ['Very positive', 'Positive', 'Fair', 'Needs encouragement']
const INTEREST = ['High', 'Moderate', 'Low']

export function useClassAverages(students: Student[], term: Term) {
  const { data } = useStore()
  return useMemo(() => {
    const inTerm = data.scores.filter((s) => s.term === term)
    return new Map(students.map((c) => [c.id, averageTotal(inTerm.filter((s) => s.studentId === c.id))]))
  }, [data.scores, students, term])
}

export function RemarkLine({ label, text, written, editLabel, onEdit }: {
  label?: string
  text: string
  written: boolean
  editLabel?: string
  onEdit?: () => void
}) {
  return (
    <div className="flex items-center gap-2 whitespace-normal">
      {onEdit && (
        <button
          type="button"
          className="shrink-0 rounded-md p-1 text-ink-500 hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          aria-label={editLabel}
          onClick={onEdit}
        >
          <Pencil className="h-4 w-4" />
        </button>
      )}
      <div className="min-w-0">
        {label && <p className="text-xs text-ink-500">{label}{text && !written ? ' · automatic' : ''}</p>}
        {text ? (
          <p className="break-words text-sm text-ink-900">{text}</p>
        ) : (
          <p className="text-sm text-ink-500">No marks yet</p>
        )}
        {!label && text && !written && <p className="text-xs text-ink-500">Automatic</p>}
      </div>
    </div>
  )
}

function choices(list: string[], current: string) {
  return list.includes(current) ? list : [current, ...list]
}

export function ClassRemarkDialog({ student, term, average, onClose, onSaved }: {
  student: Student
  term: Term
  average: number | null
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { data, saveRemark } = useStore()
  const name = `${student.firstName} ${student.lastName}`
  const saved = data.remarks.find((r) => r.studentId === student.id && r.term === term && r.comment)
  const [remark, setRemark] = useState({
    conduct: saved?.conduct || 'Good',
    attitude: saved?.attitude || 'Positive',
    interest: saved?.interest || 'Moderate',
    comment: saved?.comment || automaticClassRemark(average),
  })
  const [busy, setBusy] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [problem, setProblem] = useState('')

  const suggest = async () => {
    setSuggesting(true)
    setProblem('')
    try {
      const response = await apiClient.get<ClassInsights>('/api/insights/class', { params: { classId: student.classId, term } })
      const pupil = response.data.pupils.find((p) => p.studentId === student.id)
      if (pupil?.suggestedRemark) setRemark((r) => ({ ...r, comment: pupil.suggestedRemark as string }))
      else setProblem('Enter this pupil’s marks first')
    } catch (e) {
      setProblem(errorMessage(e))
    } finally {
      setSuggesting(false)
    }
  }

  const save = async () => {
    setBusy(true)
    const ok = await saveRemark({ studentId: student.id, term, ...remark, comment: remark.comment.trim() })
    setBusy(false)
    if (!ok) return
    onSaved(`Remark saved for ${name}`)
    onClose()
  }

  const pick = (label: string, key: 'conduct' | 'attitude' | 'interest', list: string[]) => (
    <Field label={label}>
      <select className="input" value={remark[key]} onChange={(e) => setRemark({ ...remark, [key]: e.target.value })}>
        {choices(list, remark[key]).map((v) => <option key={v}>{v}</option>)}
      </select>
    </Field>
  )

  return (
    <Modal
      open
      onClose={onClose}
      title={`Class teacher’s remark · ${name}`}
      footer={
        <>
          <Button variant="secondary" onClick={() => void suggest()} disabled={suggesting || busy}>
            <Sparkles className="h-4 w-4" /> {suggesting ? 'Working it out…' : 'Suggest from marks'}
          </Button>
          <Button write onClick={() => void save()} disabled={busy || !remark.comment.trim()}>
            <Save className="h-4 w-4" /> {busy ? 'Saving…' : 'Save remark'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {pick('Conduct', 'conduct', CONDUCT)}
          {pick('Attitude', 'attitude', ATTITUDE)}
          {pick('Interest', 'interest', INTEREST)}
        </div>
        <Field label="Remark" error={problem || undefined}>
          <textarea className="input min-h-28" maxLength={500} value={remark.comment} onChange={(e) => setRemark({ ...remark, comment: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}

export function ClassRemarks({ students, term, onSaved }: { students: Student[]; term: Term; onSaved: (message: string) => void }) {
  const { data } = useStore()
  const averages = useClassAverages(students, term)
  const [editing, setEditing] = useState<Student | null>(null)

  if (!students.length) return <EmptyState title="No active students in this class" />
  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-ink-100">
          <thead className="bg-ink-50">
            <tr>
              <th className="th">Student</th>
              <th className="th">Your remark</th>
              <th className="th">Report card</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {students.map((s) => {
              const written = data.remarks.find((r) => r.studentId === s.id && r.term === term)?.comment ?? ''
              const status = data.reportApprovals.find((r) => r.studentId === s.id && r.term === term)?.status
              return (
                <tr key={s.id}>
                  <td className="td font-medium text-ink-950">{s.lastName}, {s.firstName}</td>
                  <td className="td min-w-[11rem] sm:min-w-[18rem]">
                    <RemarkLine
                      text={written || automaticClassRemark(averages.get(s.id) ?? null)}
                      written={!!written}
                      editLabel={`Edit remark for ${s.firstName} ${s.lastName}`}
                      onEdit={status === 'approved' ? undefined : () => setEditing(s)}
                    />
                  </td>
                  <td className="td">
                    <Badge tone={status === 'approved' ? 'green' : status === 'returned' ? 'amber' : 'gray'}>
                      {status === 'approved' ? 'Approved' : status === 'returned' ? 'Sent back' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="td text-right">
                    <Link href={`/results/report/${s.id}?term=${encodeURIComponent(term)}`} className="link text-sm">View</Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {editing && (
        <ClassRemarkDialog
          student={editing}
          term={term}
          average={averages.get(editing.id) ?? null}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
    </>
  )
}
