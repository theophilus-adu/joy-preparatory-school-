'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, ConfirmDialog, Field, Modal, Spinner } from '@/components/ui'
import { useStore } from '@/lib/store'
import { call, useIdempotencyKey } from '@/lib/use-api'
import { formatDate } from '@/lib/utils'
import type { HouseOut, SectionOut } from '@/components/classroom/types'
import { fullName, localPhone, NEXT_LABEL, NEXT_STATUS, STATUS_LABEL, STATUS_TONE, type Application, type ApplicationStatus, type EnrollResult } from './shared'

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 py-2 text-sm">
      <dt className="text-ink-500">{label}</dt>
      <dd className="min-w-0 break-words text-ink-950">{value}</dd>
    </div>
  )
}

export function ApplicationDialog({
  application,
  className,
  onClose,
  onChanged,
  onEnroll,
}: {
  application: Application | null
  className: string
  onClose: () => void
  onChanged: (next: Application) => void
  onEnroll: (application: Application) => void
}) {
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<ApplicationStatus | null>(null)

  useEffect(() => {
    setNotes(application?.notes ?? '')
    setError('')
    setPending(null)
  }, [application])

  if (!application) return null

  const move = async (status: ApplicationStatus) => {
    setBusy(true)
    setError('')
    const result = await call<Application>('post', `/admissions/${application.id}/status`, { status, notes: notes.trim() || null })
    setBusy(false)
    setPending(null)
    if (!result.ok) {
      setError(result.message)
      return
    }
    onChanged(result.data)
  }

  const options = NEXT_STATUS[application.status]

  return (
    <>
      <Modal
        open
        wide
        onClose={onClose}
        title={fullName(application)}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            {application.status === 'accepted' && (
              <Button onClick={() => onEnroll(application)}>Enroll pupil</Button>
            )}
          </>
        }
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONE[application.status]}>{STATUS_LABEL[application.status]}</Badge>
            <span className="font-mono text-sm text-ink-500">{application.tracking_number}</span>
          </div>
          <dl className="divide-y divide-ink-100">
            <Row label="Class" value={className} />
            <Row label="Gender" value={application.gender === 'male' ? 'Male' : 'Female'} />
            <Row label="Date of birth" value={formatDate(application.date_of_birth)} />
            <Row label="Guardian" value={application.guardian_name} />
            <Row label="Phone" value={localPhone(application.guardian_phone)} />
            <Row label="Email" value={application.guardian_email} />
            <Row label="Address" value={application.address} />
            <Row label="Previous school" value={application.previous_school} />
            <Row label="Medical notes" value={application.medical_notes} />
          </dl>
          {options.length > 0 && (
            <div className="space-y-3 border-t border-ink-100 pt-4">
              <Field label="Note" optional>
                <textarea className="input min-h-20" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
              <div className="flex flex-wrap gap-2">
                {options.map((status) => (
                  <Button
                    key={status}
                    variant={status === 'rejected' ? 'secondary' : 'primary'}
                    disabled={busy}
                    write={status !== 'rejected' && status !== 'accepted'}
                    onClick={() => (status === 'rejected' || status === 'accepted' ? setPending(status) : void move(status))}
                  >
                    {busy && pending === status ? <Spinner className="h-4 w-4" /> : null}
                    {NEXT_LABEL[status]}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
      <ConfirmDialog
        open={pending !== null}
        title={pending === 'accepted' ? 'Accept this application?' : 'Decline this application?'}
        confirmLabel={pending === 'accepted' ? 'Accept' : 'Decline'}
        danger={pending === 'rejected'}
        onCancel={() => setPending(null)}
        onConfirm={() => (pending ? move(pending) : undefined)}
      >
        <p className="text-sm text-ink-700">The guardian is notified by SMS.</p>
      </ConfirmDialog>
    </>
  )
}

export function EnrollDialog({
  application,
  sections,
  houses,
  onClose,
  onDone,
}: {
  application: Application | null
  sections: SectionOut[]
  houses: HouseOut[]
  onClose: () => void
  onDone: (result: EnrollResult, application: Application) => void
}) {
  const { refresh } = useStore()
  const key = useIdempotencyKey()
  const [sectionId, setSectionId] = useState('')
  const [houseId, setHouseId] = useState('')
  const [boarding, setBoarding] = useState<'day' | 'boarder'>('day')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!application) return
    const match = sections.find((s) => s.class_id === application.class_applied_id)
    setSectionId(match ? String(match.id) : '')
    setHouseId('')
    setBoarding('day')
    setError('')
  }, [application, sections])

  if (!application) return null

  const submit = async () => {
    if (!sectionId) {
      setError('Choose a class section.')
      return
    }
    setBusy(true)
    setError('')
    const result = await call<EnrollResult>('post', `/admissions/${application.id}/enroll`, {
      section_id: Number(sectionId),
      house_id: houseId ? Number(houseId) : null,
      boarding_status: boarding,
    }, key)
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    onDone(result.data, application)
    void refresh()
  }

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title={`Enroll ${fullName(application)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy} write>
            {busy && <Spinner className="h-4 w-4" />} Enroll
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Class section">
          <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            <option value="">Choose a section…</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
        </Field>
        <Field label="House" optional>
          <select className="input" value={houseId} onChange={(e) => setHouseId(e.target.value)}>
            <option value="">None</option>
            {houses.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Attendance">
          <select className="input" value={boarding} onChange={(e) => setBoarding(e.target.value as 'day' | 'boarder')}>
            <option value="day">Day</option>
            <option value="boarder">Boarder</option>
          </select>
        </Field>
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      </div>
    </Modal>
  )
}
