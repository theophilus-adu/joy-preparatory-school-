'use client'

import { Save } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Modal } from '@/components/ui'
import { useStore } from '@/lib/store'
import type { Term } from '@/lib/types'
import { automaticHeadRemark } from '@/lib/utils'

export function HeadRemarkDialog({ studentId, name, term, average, onClose, onSaved }: {
  studentId: string
  name: string
  term: Term
  average: number | null
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const { data, saveHeadRemark } = useStore()
  const saved = data.remarks.find((r) => r.studentId === studentId && r.term === term)?.headComment ?? ''
  const automatic = automaticHeadRemark(average)
  const [text, setText] = useState(saved || automatic)
  const [busy, setBusy] = useState(false)

  const save = async (comment: string, message: string) => {
    setBusy(true)
    const ok = await saveHeadRemark(studentId, term, comment)
    setBusy(false)
    if (!ok) return
    onSaved(message)
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Headteacher’s remark · ${name}`}
      footer={
        <>
          {saved && (
            <Button variant="secondary" write disabled={busy} onClick={() => void save('', `Automatic remark is back for ${name}`)}>
              Use automatic remark
            </Button>
          )}
          <Button write disabled={busy || !text.trim() || text.trim() === saved} onClick={() => void save(text.trim(), `Remark saved for ${name}`)}>
            <Save className="h-4 w-4" /> {busy ? 'Saving…' : 'Save remark'}
          </Button>
        </>
      }
    >
      <Field label="Remark">
        <textarea className="input min-h-28" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
    </Modal>
  )
}
