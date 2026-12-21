'use client'

import { Check, Copy, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Button, Modal } from '@/components/ui'
import type { EnrollResult } from './shared'
import { localPhone } from './shared'

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="secondary"
      size="sm"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 1800)
        } catch {
          setDone(false)
        }
      }}
    >
      {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copied' : 'Copy'}
    </Button>
  )
}

export function CredentialsDialog({ result, name, onClose }: { result: EnrollResult | null; name: string; onClose: () => void }) {
  return (
    <Modal
      open={result !== null}
      onClose={onClose}
      title="Pupil enrolled"
      footer={<Button onClick={onClose}>I have noted these</Button>}
    >
      {result && (
        <div className="space-y-4">
          <div className="rounded-lg border border-ink-200 bg-ink-50 px-4 py-3">
            <p className="text-sm text-ink-500">{name}</p>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="font-mono text-lg font-semibold text-ink-950" data-testid="index-number">{result.index_number}</p>
              <CopyButton text={result.index_number} label="Copy index number" />
            </div>
          </div>
          {result.new_parent_logins.length === 0 ? (
            <p className="text-sm text-ink-500">The guardian already has a portal account.</p>
          ) : (
            result.new_parent_logins.map((login) => (
              <div key={login.phone} className="rounded-lg border border-ink-200 px-4 py-3">
                <p className="text-sm text-ink-500">Guardian sign-in</p>
                <p className="mt-0.5 font-medium text-ink-950">{localPhone(login.phone)}</p>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="font-mono text-base font-semibold text-ink-950" data-testid="temporary-password" data-joy-private="">{login.temporary_password}</p>
                  <CopyButton text={login.temporary_password} label="Copy temporary password" />
                </div>
              </div>
            ))
          )}
          <div className="flex gap-2.5 rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-700">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Shown once. Give it to the guardian in person; they must change it at first sign-in.</p>
          </div>
        </div>
      )}
    </Modal>
  )
}
