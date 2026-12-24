'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, ErrorNote, Loading, Modal } from '@/components/ui'
import { call, downloadFile, useApi } from '@/lib/use-api'
import type { Homework, Submission } from './shared'

interface Payload {
  homework_id: number
  max_score: number
  students: Submission[]
}

function Row({ homework, row, canMark, onSaved, toast }: { homework: Homework; row: Submission; canMark: boolean; onSaved: () => void; toast: (m: string) => void }) {
  const [score, setScore] = useState(row.score === null ? '' : String(row.score))
  const [feedback, setFeedback] = useState(row.feedback ?? '')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const value = Number(score)
    if (score === '' || Number.isNaN(value) || value < 0 || value > homework.max_score) {
      toast(`Enter a score from 0 to ${homework.max_score}`)
      return
    }
    setBusy(true)
    const result = await call('put', `/homework/${homework.id}/submissions/${row.student_id}/mark`, { score: value, feedback: feedback.trim() || null })
    setBusy(false)
    if (!result.ok) return toast(result.message)
    toast('Mark saved')
    onSaved()
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-ink-950">{row.name}</p>
        {row.submitted ? (
          <div className="flex items-center gap-2">
            {row.is_late && <Badge tone="amber">Late</Badge>}
            <Badge tone="green">Submitted</Badge>
          </div>
        ) : (
          <Badge>Not submitted</Badge>
        )}
      </div>
      {row.submitted && (
        <>
          {row.text && <p className="whitespace-pre-wrap rounded-md bg-ink-50 px-3 py-2 text-sm text-ink-800">{row.text}</p>}
          <div className="flex flex-wrap items-end gap-2">
            {row.has_file && (
              <Button size="sm" variant="secondary" onClick={async () => {
                const r = await downloadFile(`/homework/${homework.id}/submissions/${row.student_id}/file`, `${row.name}-submission`)
                if (!r.ok) toast(r.message)
              }}>
                <Download className="h-3.5 w-3.5" /> File
              </Button>
            )}
            {canMark ? (
              <>
                <label className="block w-24">
                  <span className="label">Score</span>
                  <input className="input tabular-nums" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} />
                </label>
                <label className="block min-w-0 flex-1">
                  <span className="label">Feedback</span>
                  <input className="input" maxLength={500} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                </label>
                <Button write size="sm" onClick={save} disabled={busy}>Save</Button>
              </>
            ) : (
              <p className="min-w-0 flex-1 text-sm text-ink-700">
                {row.score === null ? 'Not marked yet' : `Score ${row.score} of ${homework.max_score}`}
                {row.feedback ? ` · ${row.feedback}` : ''}
              </p>
            )}
          </div>
        </>
      )}
    </li>
  )
}

export function SubmissionsDialog({ homework, canMark, onClose, toast }: { homework: Homework | null; canMark: boolean; onClose: () => void; toast: (m: string) => void }) {
  const data = useApi<Payload>(homework ? `/homework/${homework.id}/submissions` : null)

  return (
    <Modal open={homework !== null} wide onClose={onClose} title={homework ? `${homework.title} · out of ${homework.max_score}` : 'Submissions'}>
      {data.error ? (
        <ErrorNote message={data.error} onRetry={() => void data.reload()} />
      ) : !data.data || data.loading ? (
        <Loading rows={4} />
      ) : (
        <ul className="divide-y divide-ink-100">
          {homework && data.data.students.map((row) => (
            <Row key={`${row.student_id}-${row.score}`} homework={homework} row={row} canMark={canMark} onSaved={() => void data.reload()} toast={toast} />
          ))}
        </ul>
      )}
    </Modal>
  )
}
