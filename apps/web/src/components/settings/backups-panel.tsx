'use client'

import { Cloud, CloudOff, DatabaseBackup } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, ErrorNote, Loading, Toast } from '@/components/ui'
import { formatDateTime } from '@/lib/utils'
import { call, useApi } from '@/lib/use-api'

interface Status {
  google_drive_configured: boolean
  scheduled_daily_at_utc: string | null
  retention_days: number
  last_attempt: { status: string; at: string } | null
  last_success_at: string | null
  last_success_on_drive: boolean
}

interface Backup {
  id: number
  size_bytes: number | null
  status: string
  drive_file_id: string | null
  created_at: string
  uploaded_at: string | null
}

function size(bytes: number | null) {
  if (bytes === null) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function BackupBadge({ status }: { status: string }) {
  if (status === 'uploaded') return <Badge tone="green" className="whitespace-nowrap">On Drive</Badge>
  if (status === 'local_only') return <span title="Saved on the server only"><Badge tone="amber" className="whitespace-nowrap">Server only</Badge></span>
  return <Badge tone="red">Failed</Badge>
}

export function BackupsPanel() {
  const status = useApi<Status>('/admin/backups/status')
  const list = useApi<Backup[]>('/admin/backups')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const run = async () => {
    setConfirm(false)
    setBusy(true)
    const result = await call<Backup>('post', '/admin/backups/run')
    setBusy(false)
    if (!result.ok) setToast(result.message)
    else if (result.data.status === 'uploaded') setToast('Backup saved to Google Drive')
    else if (result.data.status === 'local_only') setToast('Backup saved on the server')
    else setToast('The backup failed. Check the server log.')
    await Promise.all([status.reload(), list.reload()])
  }

  const s = status.data
  const rows = (list.data ?? []).slice(0, 8)

  return (
    <Card>
      <CardHeader
        title="Backups"
        action={
          <Button size="sm" onClick={() => setConfirm(true)} disabled={busy || status.loading}>
            <DatabaseBackup className="h-4 w-4" /> {busy ? 'Backing up' : 'Back up now'}
          </Button>
        }
      />
      {status.loading || list.loading ? (
        <Loading rows={2} />
      ) : status.error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={status.error} onRetry={status.reload} />
        </div>
      ) : (
        s && (
          <div className="space-y-4 px-5 pb-5">
            <div className="flex items-center gap-2 text-sm">
              {s.google_drive_configured ? (
                <>
                  <Cloud className="h-4 w-4 text-emerald-700" />
                  <span className="text-ink-800">Google Drive is connected</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-4 w-4 text-amber-700" />
                  <span className="text-ink-800">Google Drive is not connected. Backups stay on the server.</span>
                </>
              )}
            </div>
            <dl className="divide-y divide-ink-100 border-y border-ink-100 text-sm">
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-ink-500">Last good backup</dt>
                <dd className="text-right font-medium tabular-nums text-ink-950">{s.last_success_at ? formatDateTime(s.last_success_at) : 'None yet'}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-ink-500">Daily schedule</dt>
                <dd className="text-right font-medium text-ink-950">{s.scheduled_daily_at_utc ? `${s.scheduled_daily_at_utc} UTC` : 'Switched off'}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-ink-500">Kept for</dt>
                <dd className="text-right font-medium text-ink-950">{s.retention_days} days</dd>
              </div>
            </dl>
            {s.last_attempt && s.last_attempt.status !== 'uploaded' && s.last_attempt.status !== 'local_only' && (
              <ErrorNote message="The latest backup attempt failed. Run one now, and check the server log if it fails again." />
            )}
            {list.error ? (
              <ErrorNote message={list.error} onRetry={list.reload} />
            ) : rows.length === 0 ? (
              <EmptyState title="No backups yet" />
            ) : (
              <div className="overflow-x-auto" role="region" aria-label="Recent backups" tabIndex={0}>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-y border-ink-200">
                      <th className="th px-0">When</th>
                      <th className="th text-right">Size</th>
                      <th className="th">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {rows.map((b) => (
                      <tr key={b.id}>
                        <td className="td whitespace-nowrap px-0 text-ink-950">{formatDateTime(b.created_at)}</td>
                        <td className="td text-right tabular-nums">{size(b.size_bytes)}</td>
                        <td className="td">
                          <BackupBadge status={b.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}
      <ConfirmDialog
        open={confirm}
        title="Back up the database now?"
        description="This takes a copy of all school data. It can take a few seconds."
        confirmLabel="Back up now"
        onConfirm={run}
        onCancel={() => setConfirm(false)}
      />
      <Toast message={toast} onDone={() => setToast(null)} />
    </Card>
  )
}
