'use client'

import { Camera, CreditCard } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { checkFile, IMAGE_EXTENSIONS } from '@/components/classwork/shared'
import { useSetup } from '@/components/classroom/use-setup'
import { Avatar, Button, Card, Field, Modal, Spinner, Toast } from '@/components/ui'
import { call, downloadFile, fetchBlobUrl } from '@/lib/use-api'

export function StudentExtras({ studentId, first, last, canUpload }: { studentId: string; first: string; last: string; canUpload: boolean }) {
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    fetchBlobUrl(`/students/${studentId}/photo`)
      .then((u) => {
        if (cancelled) URL.revokeObjectURL(u)
        else {
          url = u
          setPhoto(u)
        }
      })
      .catch(() => !cancelled && setPhoto(null))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [studentId])

  const upload = async (file: File) => {
    const problem = checkFile(file, IMAGE_EXTENSIONS)
    if (problem) return setToast(problem)
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    const result = await call('post', `/students/${studentId}/photo`, body)
    if (!result.ok) {
      setBusy(false)
      return setToast(result.message)
    }
    try {
      const next = await fetchBlobUrl(`/students/${studentId}/photo`)
      setPhoto((old) => {
        if (old) URL.revokeObjectURL(old)
        return next
      })
    } catch {
      setPhoto(null)
    }
    setBusy(false)
    setToast('Photo updated')
  }

  const idCard = async () => {
    setBusy(true)
    const result = await downloadFile(`/students/${studentId}/id-card.pdf`, 'id-card.pdf')
    setBusy(false)
    if (!result.ok) setToast(result.message)
  }

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center gap-4 px-6 py-4">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={`${first} ${last}`} className="h-20 w-20 rounded-md border border-ink-200 object-cover" />
        ) : (
          <Avatar first={first} last={last} size="lg" />
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={idCard} disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />} ID card
          </Button>
          {canUpload && (
            <>
              <Button variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
                <Camera className="h-4 w-4" /> {photo ? 'Change photo' : 'Add photo'}
              </Button>
              <input
                ref={input}
                type="file"
                className="sr-only"
                tabIndex={-1}
                aria-label="Student photo"
                accept={IMAGE_EXTENSIONS.join(',')}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void upload(file)
                }}
              />
            </>
          )}
        </div>
      </div>
      <Toast message={toast} onDone={() => setToast(null)} />
    </Card>
  )
}

export function ClassIdCards() {
  const [open, setOpen] = useState(false)
  const [sectionId, setSectionId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const setup = useSetup()

  const print = async () => {
    if (!sectionId) return setError('Choose a class.')
    setBusy(true)
    setError('')
    const result = await downloadFile(`/students/id-cards/section/${sectionId}.pdf`, 'id-cards.pdf')
    setBusy(false)
    if (!result.ok) return setError(result.message)
    setOpen(false)
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <CreditCard className="h-4 w-4" /> ID cards
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Print ID cards"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={print} disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Download PDF</Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Class">
            <select className="input" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              <option value="">Choose…</option>
              {setup.sections.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </Field>
          {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        </div>
      </Modal>
    </>
  )
}
