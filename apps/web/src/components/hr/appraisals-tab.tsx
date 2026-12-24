'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorNote, Field, Loading, Modal, Toast } from '@/components/ui'
import { formatDate } from '@/lib/utils'
import { call, useApi } from '@/lib/use-api'
import { num, today } from './shared'

export interface Appraisal {
  id: number
  term_id: number | null
  term: string | null
  appraiser: string | null
  criteria: Record<string, number>
  overall_rating: number
  strengths: string | null
  improvements: string | null
  goals: string | null
  created_at: string
}

interface Reviewable {
  id: number
  full_name: string
  role: string
  position: string
}

interface Log {
  id: number
  log_date: string
  category: string
  note: string
}

interface TermRow {
  id: number
  name: string
  academic_year_id: number
}

const CRITERIA = ['Teaching quality', 'Class management', 'Punctuality', 'Teamwork', 'Professional conduct']
const CATEGORIES = ['Commendation', 'Punctuality', 'Conduct', 'Training', 'Concern']

export function AppraisalList({ items }: { items: Appraisal[] }) {
  return (
    <ul className="divide-y divide-ink-100 px-5 pb-3">
      {items.map((a) => (
        <li key={a.id} className="space-y-2 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-ink-500">
              {formatDate(a.created_at.slice(0, 10))}
              {a.term ? ` · ${a.term}` : ''}
              {a.appraiser ? ` · by ${a.appraiser}` : ''}
            </span>
            <Badge tone={num(a.overall_rating) >= 4 ? 'green' : num(a.overall_rating) >= 3 ? 'amber' : 'red'}>{num(a.overall_rating).toFixed(1)} of 5</Badge>
          </div>
          <p className="text-[13px] text-ink-600">
            {Object.entries(a.criteria)
              .map(([name, score]) => `${name} ${score}`)
              .join(' · ')}
          </p>
          {a.strengths && <p className="text-sm text-ink-800"><span className="font-semibold">Strengths. </span>{a.strengths}</p>}
          {a.improvements && <p className="text-sm text-ink-800"><span className="font-semibold">To improve. </span>{a.improvements}</p>}
          {a.goals && <p className="text-sm text-ink-800"><span className="font-semibold">Goals. </span>{a.goals}</p>}
        </li>
      ))}
    </ul>
  )
}

export function MyAppraisalTab() {
  const mine = useApi<Appraisal[]>('/hr/appraisals/mine')
  return (
    <Card>
      <CardHeader title="My appraisals" />
      {mine.loading ? (
        <Loading />
      ) : mine.error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={mine.error} onRetry={mine.reload} />
        </div>
      ) : (mine.data ?? []).length === 0 ? (
        <EmptyState title="No appraisal yet" description="When your reviewer writes one, it appears here." />
      ) : (
        <AppraisalList items={mine.data ?? []} />
      )}
    </Card>
  )
}

export function AppraisalsTab() {
  const staff = useApi<Reviewable[]>('/hr/appraisals/reviewable')
  const terms = useApi<TermRow[]>('/setup/terms')
  const [staffId, setStaffId] = useState('')
  const appraisals = useApi<Appraisal[]>(staffId ? '/hr/appraisals' : null, { staff_id: staffId })
  const logs = useApi<Log[]>(staffId ? '/hr/performance-logs' : null, { staff_id: staffId })
  const [appraisalOpen, setAppraisalOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [ratings, setRatings] = useState<Record<string, number>>(() => Object.fromEntries(CRITERIA.map((c) => [c, 3])))
  const [text, setText] = useState({ strengths: '', improvements: '', goals: '', term: '' })
  const [log, setLog] = useState({ category: CATEGORIES[0], note: '', log_date: today() })

  const saveAppraisal = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await call('post', '/hr/appraisals', {
      staff_id: Number(staffId),
      term_id: text.term ? Number(text.term) : null,
      criteria: ratings,
      strengths: text.strengths.trim() || null,
      improvements: text.improvements.trim() || null,
      goals: text.goals.trim() || null,
    })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setAppraisalOpen(false)
    setText({ strengths: '', improvements: '', goals: '', term: '' })
    setRatings(Object.fromEntries(CRITERIA.map((c) => [c, 3])))
    setToast('Appraisal saved')
    await appraisals.reload()
  }

  const saveLog = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    const result = await call('post', '/hr/performance-logs', { staff_id: Number(staffId), ...log })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setLogOpen(false)
    setLog({ category: CATEGORIES[0], note: '', log_date: today() })
    setToast('Note added')
    await logs.reload()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block min-w-[14rem]">
          <span className="label">Staff member</span>
          <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
            <option value="">Choose a staff member</option>
            {(staff.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} · {s.position}
              </option>
            ))}
          </select>
        </label>
        {staffId && (
          <div className="flex gap-2">
            <Button
              onClick={() => {
                setError('')
                setAppraisalOpen(true)
              }}
            >
              <Plus className="h-4 w-4" /> Appraisal
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setError('')
                setLogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" /> Note
            </Button>
          </div>
        )}
      </div>
      {staff.error && <ErrorNote message={staff.error} onRetry={staff.reload} />}

      {staff.data && staff.data.length === 0 ? (
        <Card>
          <EmptyState title="Nobody for you to review" description="The proprietor reviews the headteacher and accountant. The headteacher reviews the teachers." />
        </Card>
      ) : !staffId ? (
        <Card>
          <EmptyState title="Choose a staff member to see their record" />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Appraisals" />
            {appraisals.loading ? (
              <Loading />
            ) : appraisals.error ? (
              <div className="px-5 pb-5">
                <ErrorNote message={appraisals.error} onRetry={appraisals.reload} />
              </div>
            ) : (appraisals.data ?? []).length === 0 ? (
              <EmptyState title="No appraisals yet" />
            ) : (
              <AppraisalList items={appraisals.data ?? []} />
            )}
          </Card>
          <Card>
            <CardHeader title="Performance notes" />
            {logs.loading ? (
              <Loading />
            ) : logs.error ? (
              <div className="px-5 pb-5">
                <ErrorNote message={logs.error} onRetry={logs.reload} />
              </div>
            ) : (logs.data ?? []).length === 0 ? (
              <EmptyState title="No notes yet" />
            ) : (
              <ul className="divide-y divide-ink-100 px-5 pb-3">
                {logs.data?.map((l) => (
                  <li key={l.id} className="py-3">
                    <div className="flex items-center justify-between gap-3">
                      <Badge>{l.category}</Badge>
                      <span className="text-[13px] text-ink-500">{formatDate(l.log_date)}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-ink-800">{l.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={appraisalOpen}
        onClose={() => setAppraisalOpen(false)}
        title="New appraisal"
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setAppraisalOpen(false)}>
              Cancel
            </Button>
            <Button write type="submit" form="appraisal-form" disabled={busy}>
              {busy ? 'Saving' : 'Save appraisal'}
            </Button>
          </>
        }
      >
        <form id="appraisal-form" onSubmit={saveAppraisal} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {CRITERIA.map((name) => (
              <Field key={name} label={name}>
                <select className="input" value={ratings[name]} onChange={(e) => setRatings({ ...ratings, [name]: Number(e.target.value) })}>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 5 ? '· Excellent' : n === 1 ? '· Poor' : ''}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
            <Field label="Term" optional>
              <select className="input" value={text.term} onChange={(e) => setText({ ...text, term: e.target.value })}>
                <option value="">Not tied to a term</option>
                {(terms.data ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Strengths" optional>
            <textarea className="input min-h-16" value={text.strengths} onChange={(e) => setText({ ...text, strengths: e.target.value })} />
          </Field>
          <Field label="To improve" optional>
            <textarea className="input min-h-16" value={text.improvements} onChange={(e) => setText({ ...text, improvements: e.target.value })} />
          </Field>
          <Field label="Goals" optional>
            <textarea className="input min-h-16" value={text.goals} onChange={(e) => setText({ ...text, goals: e.target.value })} />
          </Field>
          {error && <ErrorNote message={error} />}
        </form>
      </Modal>

      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Add a note"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogOpen(false)}>
              Cancel
            </Button>
            <Button write type="submit" form="log-form" disabled={busy}>
              {busy ? 'Saving' : 'Add note'}
            </Button>
          </>
        }
      >
        <form id="log-form" onSubmit={saveLog} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <select className="input" value={log.category} onChange={(e) => setLog({ ...log, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input type="date" className="input" max={today()} value={log.log_date} onChange={(e) => setLog({ ...log, log_date: e.target.value })} required />
            </Field>
          </div>
          <Field label="Note">
            <textarea className="input min-h-24" minLength={3} value={log.note} onChange={(e) => setLog({ ...log, note: e.target.value })} required />
          </Field>
          {error && <ErrorNote message={error} />}
        </form>
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
