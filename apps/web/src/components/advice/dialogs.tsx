'use client'

import { useEffect, useState } from 'react'
import { Button, ErrorNote, Field, Modal } from '@/components/ui'
import { call } from '@/lib/use-api'
import { cedis, type AdviceData, type AdviceGroup, type AdviceItem } from './types'

const LIMIT = 650

export function SendDialog({ item, onClose, onSent, onStale }: { item: AdviceItem | null; onClose: () => void; onSent: (message: string) => void; onStale: () => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const sms = item?.action.type === 'sms'
  const limit = sms ? LIMIT : 2000

  useEffect(() => {
    setText(item?.action.text ?? '')
    setError('')
  }, [item])

  async function send() {
    if (!item || busy) return
    setBusy(true)
    const result = await call<{ to: string; next: string | null }>('post', `/api/advice/${item.id}/send`, { text, value: item.value })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      onStale()
      return
    }
    onSent(`Sent to ${result.data.to}`)
  }

  return (
    <Modal
      open={item !== null}
      onClose={onClose}
      title={item?.action.label ?? 'Send'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={send} disabled={busy || text.trim().length < 10 || text.length > limit}>{busy ? 'Sending…' : sms ? 'Send text' : 'Send message'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Message" hint={`${text.length} of ${limit} letters`}>
          <textarea className="input min-h-[150px]" value={text} maxLength={limit} onChange={(e) => setText(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function SendAllDialog({ group, onClose, onSent }: { group: AdviceGroup | null; onClose: () => void; onSent: (message: string) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ sent: number; skipped: string[] } | null>(null)
  const items = group?.items.filter((i) => i.action.type === 'sms') ?? []

  useEffect(() => {
    setError('')
    setResult(null)
  }, [group])

  const finish = () => (result?.sent ? onSent(`${result.sent} sent`) : onClose())

  async function send() {
    if (busy) return
    setBusy(true)
    const answer = await call<{ sent: number; skipped: string[]; changed: number }>('post', '/api/advice/send-all', { ids: items.map((i) => Number(i.id)) })
    setBusy(false)
    if (!answer.ok) return setError(answer.message)
    const { sent, skipped, changed } = answer.data
    if (!skipped.length && sent) return onSent(`${sent} sent`)
    setResult({ sent, skipped: changed && !skipped.length ? ['Someone has already acted on these.'] : skipped })
  }

  if (result) {
    return (
      <Modal open={group !== null} onClose={finish} title={`${result.sent} sent, ${items.length - result.sent} not sent`} footer={<Button onClick={finish}>OK</Button>}>
        <ul className="max-h-[46vh] space-y-2 overflow-y-auto">
          {result.skipped.map((reason) => (
            <li key={reason} className="rounded-xl border border-ink-200 px-3.5 py-3 text-[13px] text-ink-800">{reason}</li>
          ))}
        </ul>
      </Modal>
    )
  }

  return (
    <Modal
      open={group !== null}
      onClose={onClose}
      title={`Text ${items.length} parents`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={send} disabled={busy}>{busy ? 'Sending…' : `Send ${items.length} texts`}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <ErrorNote message={error} />}
        <p className="text-sm text-ink-600">Each parent gets their own message:</p>
        <ul className="max-h-[46vh] space-y-2 overflow-y-auto">
          {items.map((i) => (
            <li key={i.id} className="rounded-xl border border-ink-200 px-3.5 py-3 text-[13px] text-ink-800">{i.action.text}</li>
          ))}
        </ul>
      </div>
    </Modal>
  )
}

export function BankDialog({ open, current, onClose, onSaved }: { open: boolean; current: number | null; onClose: () => void; onSaved: (data: AdviceData) => void }) {
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setAmount(current === null ? '' : String(Math.max(0, Math.round(current))))
      setError('')
    }
  }, [open, current])

  const value = Number(amount)
  const valid = amount.trim() !== '' && Number.isFinite(value) && value >= 0

  async function save() {
    if (!valid || busy) return
    setBusy(true)
    const result = await call<AdviceData>('put', '/api/advice/bank', { amount: value })
    setBusy(false)
    if (!result.ok) return setError(result.message)
    onSaved(result.data)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Money you have today"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button write onClick={save} disabled={!valid || busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorNote message={error} />}
        <Field label="Bank, mobile money and cash together (GHS)" hint={valid ? cedis(value) : undefined}>
          <input className="input" type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function BriefDialog({ brief, onClose, onSent }: { brief: { text: string; phone: string | null } | null; onClose: () => void; onSent: (message: string) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => setError(''), [brief])

  async function send() {
    if (busy) return
    setBusy(true)
    const result = await call<{ phone: string }>('post', '/api/advice/brief/send')
    setBusy(false)
    if (!result.ok) return setError(result.message)
    onSent(`Sent to ${result.data.phone}`)
  }

  return (
    <Modal
      open={brief !== null}
      onClose={onClose}
      title="Your school in one text"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button write onClick={send} disabled={busy || !brief?.phone}>{busy ? 'Sending…' : 'Send to my phone'}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && <ErrorNote message={error} />}
        <p className="whitespace-pre-line rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-900">{brief?.text}</p>
      </div>
    </Modal>
  )
}
