'use client'

import { useState } from 'react'
import type { KeyRef } from '@/lib/api'
import { useStore } from '@/lib/store'
import type { Student } from '@/lib/types'
import { useApi, useIdempotencyKey } from '@/lib/use-api'
import { cn, todayISO } from '@/lib/utils'
import { Button, Field, Modal, useBusy } from './ui'

export type StudentDraft = Omit<Student, 'id' | 'studentId'>

const EMPTY: StudentDraft = {
  firstName: '',
  lastName: '',
  gender: 'Female',
  dob: '',
  classId: '',
  house: '',
  guardianName: '',
  guardianPhone: '',
  address: '',
  admissionDate: todayISO(),
  status: 'active',
}

export function StudentFormModal({
  open,
  onClose,
  initial,
  onSubmit,
  title,
}: {
  open: boolean
  onClose: () => void
  initial?: StudentDraft
  onSubmit: (draft: StudentDraft, key: KeyRef) => void | Promise<void>
  title: string
}) {
  const { data } = useStore()
  const [draft, setDraft] = useState<StudentDraft>(initial ?? { ...EMPTY, classId: data.classes[0]?.id ?? '' })
  const [phoneError, setPhoneError] = useState('')
  const [busy, run] = useBusy()
  const key = useIdempotencyKey()
  const houses = useApi<{ id: number; name: string }[]>('/setup/houses')
  const houseNames = (houses.data ?? []).map((h) => h.name)
  const houseChoices = draft.house && !houseNames.includes(draft.house) ? [draft.house, ...houseNames] : houseNames
  const set = <K extends keyof StudentDraft>(k: K, v: StudentDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^0\d{9}$/.test(draft.guardianPhone.replace(/\s/g, ''))) {
      setPhoneError('Enter a 10-digit Ghana phone number starting with 0, e.g. 0244123456.')
      document.getElementById('guardian-phone')?.focus()
      return
    }
    void run(() =>
      onSubmit({ ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), guardianPhone: draft.guardianPhone.replace(/\s/g, '') }, key),
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="student-form" disabled={busy} write>
            {busy ? 'Saving…' : 'Save student'}
          </Button>
        </>
      }
    >
      <form id="student-form" onSubmit={submit} className="space-y-6">
        <section>
          <h4 className="mb-3 text-sm font-semibold text-ink-950">Student</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name">
              <input className="input" value={draft.firstName} onChange={(e) => set('firstName', e.target.value)} required />
            </Field>
            <Field label="Surname">
              <input className="input" value={draft.lastName} onChange={(e) => set('lastName', e.target.value)} required />
            </Field>
            <Field label="Gender">
              <select className="input" value={draft.gender} onChange={(e) => set('gender', e.target.value as Student['gender'])}>
                <option>Female</option>
                <option>Male</option>
              </select>
            </Field>
            <Field label="Date of birth">
              <input type="date" className="input" value={draft.dob} max={todayISO()} onChange={(e) => set('dob', e.target.value)} required />
            </Field>
            <Field label="Class">
              <select className="input" value={draft.classId} onChange={(e) => set('classId', e.target.value)}>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="House" error={houses.error && !houses.data ? 'The houses could not be loaded.' : undefined}>
              <select className="input" value={draft.house} onChange={(e) => set('house', e.target.value)}>
                <option value="">No house</option>
                {houseChoices.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </Field>
            <Field label="Admission date">
              <input type="date" className="input" value={draft.admissionDate} onChange={(e) => set('admissionDate', e.target.value)} required />
            </Field>
            <Field label="Status">
              <select className="input" value={draft.status} onChange={(e) => set('status', e.target.value as Student['status'])}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>
        </section>
        <section>
          <h4 className="mb-3 text-sm font-semibold text-ink-950">Parent / guardian</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <input className="input" value={draft.guardianName} onChange={(e) => set('guardianName', e.target.value)} required />
            </Field>
            <Field label="Phone" hint="10 digits, e.g. 0244123456" error={phoneError}>
              <input
                id="guardian-phone"
                className={cn('input', phoneError && 'border-red-300 focus:border-red-300 focus:ring-red-400/15')}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                placeholder="0244123456"
                aria-invalid={!!phoneError}
                value={draft.guardianPhone}
                onChange={(e) => {
                  set('guardianPhone', e.target.value)
                  if (phoneError) setPhoneError('')
                }}
                required
              />
            </Field>
            <Field label="Residential address" optional className="sm:col-span-2">
              <input className="input" placeholder="e.g. Mankrong Junction, Central Region" value={draft.address} onChange={(e) => set('address', e.target.value)} />
            </Field>
          </div>
        </section>
      </form>
    </Modal>
  )
}
