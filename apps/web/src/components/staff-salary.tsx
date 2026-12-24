'use client'

import { useState } from 'react'
import { call } from '@/lib/use-api'
import type { Staff } from '@/lib/types'
import { formatGHS } from '@/lib/utils'
import { Button, ErrorNote, Field, Modal } from './ui'

export function SalaryLine({ member, onEdit }: { member: Staff; onEdit: () => void }) {
  return (
    <div className="mt-3 flex items-center justify-between text-sm">
      <span className="text-ink-500">Monthly salary</span>
      <button onClick={onEdit} className="font-semibold tabular-nums text-ink-950 underline-offset-4 hover:underline" aria-label={`Set salary for ${member.firstName}`}>
        {member.baseSalary ? formatGHS(member.baseSalary) : 'Set'}
      </button>
    </div>
  )
}

export function SalaryModal({ member, onClose, onSaved }: { member: Staff; onClose: () => void; onSaved: () => void }) {
  const [value, setValue] = useState(member.baseSalary ? String(member.baseSalary) : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    const amount = Number(value)
    if (!value || Number.isNaN(amount) || amount < 0) {
      setError('Enter the monthly salary in cedis.')
      return
    }
    setBusy(true)
    const result = await call('put', `/api/staff/${member.id}/salary`, { baseSalary: amount })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      return
    }
    onSaved()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Salary · ${member.firstName} ${member.lastName}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy} write>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <ErrorNote message={error} />}
        <Field label="Monthly salary (GHS)">
          <input
            className="input tabular-nums"
            inputMode="decimal"
            value={value}
            onChange={(e) => /^\d*\.?\d{0,2}$/.test(e.target.value) && setValue(e.target.value)}
            autoFocus
          />
        </Field>
      </div>
    </Modal>
  )
}
