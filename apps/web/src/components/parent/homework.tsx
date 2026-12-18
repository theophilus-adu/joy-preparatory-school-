'use client'

import { Download, Paperclip } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorNote, Field, Loading, Modal } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { downloadFile, useApi } from '@/lib/use-api'
import { formatDate, formatDateTime } from '@/lib/utils'

interface Item {
  id: number
  title: string
  description: string | null
  due_date: string
  max_score: number
  original_filename: string | null
  has_file: boolean
  overdue: boolean
  submission: { submitted_at: string; is_late: boolean; score: number | null; feedback: string | null } | null
}

const ALLOWED = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.png', '.jpg', '.jpeg']
const MAX_MB = 10

function validateFile(file: File) {
  const dot = file.name.lastIndexOf('.')
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : ''
  if (!ALLOWED.includes(ext)) return 'This file type is not accepted. Use PDF, Word, Excel, PowerPoint, text or a photo.'
  if (file.size > MAX_MB * 1024 * 1024) return `The file is larger than ${MAX_MB} MB.`
  if (file.size === 0) return 'The file is empty.'
  return ''
}

function SubmitDialog({ childId, item, onClose, onDone }: { childId: string; item: Item; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() && !file) {
      setError('Write an answer or attach a file.')
      return
    }
    setBusy(true)
    setError('')
    const form = new FormData()
    if (text.trim()) form.append('text', text.trim())
    if (file) form.append('file', file)
    try {
      await apiClient.post(`/portal/children/${childId}/homework/${item.id}/submit`, form, { timeout: 60000 })
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={item.title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="homework-form" disabled={busy}>
            {busy ? 'Sending…' : item.submission ? 'Resubmit' : 'Submit'}
          </Button>
        </>
      }
    >
      <form id="homework-form" onSubmit={submit} className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Answer" optional>
          <textarea className="input min-h-28" value={text} maxLength={10000} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field label="Attach a file" optional hint={`PDF, Word, Excel, PowerPoint, text or photo · up to ${MAX_MB} MB`}>
          <input
            type="file"
            accept={ALLOWED.join(',')}
            className="input"
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null
              if (picked) {
                const problem = validateFile(picked)
                if (problem) {
                  setError(problem)
                  e.target.value = ''
                  setFile(null)
                  return
                }
              }
              setError('')
              setFile(picked)
            }}
          />
        </Field>
      </form>
    </Modal>
  )
}

export function HomeworkTab({ childId }: { childId: string }) {
  const { data, error, loading, reload } = useApi<Item[]>(`/portal/children/${childId}/homework`)
  const [target, setTarget] = useState<Item | null>(null)
  const [message, setMessage] = useState('')

  return (
    <Card>
      <CardHeader title="Homework" />
      {message && (
        <div className="px-5 pb-3">
          <ErrorNote message={message} />
        </div>
      )}
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data?.length ? (
        <EmptyState title="No homework" />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {data.map((h) => {
            const marked = h.submission?.score !== null && h.submission?.score !== undefined
            return (
              <li key={h.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink-950">{h.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">Due {formatDate(h.due_date)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {h.submission ? (
                      <Badge tone={marked ? 'green' : 'blue'}>{marked ? `${h.submission.score} / ${h.max_score}` : 'Submitted'}</Badge>
                    ) : h.overdue ? (
                      <Badge tone="red">Overdue</Badge>
                    ) : (
                      <Badge tone="amber">To do</Badge>
                    )}
                    {h.submission?.is_late && <Badge>Late</Badge>}
                  </div>
                </div>
                {h.description && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">{h.description}</p>}
                {h.submission && <p className="mt-1 text-xs text-ink-500">Sent {formatDateTime(h.submission.submitted_at)}</p>}
                {h.submission?.feedback && (
                  <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-gold-400 pl-3 text-sm text-ink-800">{h.submission.feedback}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {h.has_file && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const result = await downloadFile(`/homework/${h.id}/file`, h.original_filename ?? 'homework')
                        setMessage(result.ok ? '' : result.message)
                      }}
                    >
                      <Download className="h-4 w-4" /> {h.original_filename ?? 'Download'}
                    </Button>
                  )}
                  {!marked && (
                    <Button size="sm" onClick={() => setTarget(h)}>
                      <Paperclip className="h-4 w-4" /> {h.submission ? 'Resubmit' : 'Submit'}
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {target && (
        <SubmitDialog
          childId={childId}
          item={target}
          onClose={() => setTarget(null)}
          onDone={() => {
            setTarget(null)
            void reload()
          }}
        />
      )}
    </Card>
  )
}
