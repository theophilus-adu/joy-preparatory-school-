'use client'

import { HeartPulse, Pencil } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, CardHeader, ErrorNote, Field, Loading, Modal, Toast } from '@/components/ui'
import { hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import { call, useApi } from '@/lib/use-api'

interface Health {
  bloodGroup: string
  allergies: string
  conditions: string
  notes: string
  emergencyName: string
  emergencyPhone: string
}

const ROWS: { key: keyof Health; label: string }[] = [
  { key: 'allergies', label: 'Allergies' },
  { key: 'conditions', label: 'Medical conditions' },
  { key: 'notes', label: 'Notes' },
  { key: 'bloodGroup', label: 'Blood group' },
]

export function StudentHealth({ studentId }: { studentId: string }) {
  const { user } = useStore()
  const canEdit = hasPermission(user, 'student.health.edit')
  const health = useApi<Health>(`/api/students/${studentId}/health`)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<Health | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState<string | null>(null)

  const open = () => {
    setDraft(health.data)
    setError('')
    setEditing(true)
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    const result = await call<Health>('put', `/api/students/${studentId}/health`, draft)
    setSaving(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    health.setData(result.data)
    setEditing(false)
    setToast('Health details saved')
  }

  const set = (key: keyof Health) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((d) => (d ? { ...d, [key]: e.target.value } : d))

  const data = health.data
  const filled = data ? ROWS.filter((row) => data[row.key]) : []

  return (
    <Card>
      <CardHeader
        title="Health and emergency"
        action={
          canEdit && data ? (
            <Button variant="secondary" size="sm" onClick={open} aria-label="Edit health details">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          ) : undefined
        }
      />
      {health.loading ? (
        <Loading />
      ) : health.error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={health.error} onRetry={health.reload} />
        </div>
      ) : data ? (
        <div className="space-y-3 px-5 py-4 text-sm">
          {filled.length === 0 ? (
            <p className="flex items-center gap-2 text-ink-500">
              <HeartPulse className="h-4 w-4" /> No allergies or conditions recorded.
            </p>
          ) : (
            filled.map((row) => (
              <p key={row.key}>
                <span className="font-semibold text-ink-950">{row.label}. </span>
                <span className="text-ink-800">{data[row.key]}</span>
              </p>
            ))
          )}
          <p className="border-t border-ink-100 pt-3">
            <span className="font-semibold text-ink-950">Emergency contact. </span>
            {data.emergencyName || data.emergencyPhone ? (
              <span className="text-ink-800">
                {data.emergencyName}
                {data.emergencyPhone && (
                  <>
                    {' '}
                    <a href={`tel:${data.emergencyPhone}`} className="link">{data.emergencyPhone}</a>
                  </>
                )}
              </span>
            ) : (
              <span className="text-ink-500">Not recorded</span>
            )}
          </p>
        </div>
      ) : null}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Health and emergency"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
            <Button write onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </>
        }
      >
        {draft && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Blood group" optional>
              <input className="input" maxLength={5} value={draft.bloodGroup} onChange={set('bloodGroup')} />
            </Field>
            <Field label="Allergies" optional>
              <input className="input" maxLength={1000} value={draft.allergies} onChange={set('allergies')} />
            </Field>
            <Field label="Medical conditions" optional className="sm:col-span-2">
              <input className="input" maxLength={1000} value={draft.conditions} onChange={set('conditions')} />
            </Field>
            <Field label="Notes" optional className="sm:col-span-2">
              <textarea className="input min-h-20" maxLength={2000} value={draft.notes} onChange={set('notes')} />
            </Field>
            <Field label="Emergency contact name" optional>
              <input className="input" maxLength={200} value={draft.emergencyName} onChange={set('emergencyName')} />
            </Field>
            <Field label="Emergency contact phone" optional hint="10 digits, e.g. 0244123456">
              <input className="input" maxLength={20} inputMode="tel" value={draft.emergencyPhone} onChange={set('emergencyPhone')} />
            </Field>
            {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          </div>
        )}
      </Modal>
      <Toast message={toast} onDone={() => setToast(null)} />
    </Card>
  )
}
