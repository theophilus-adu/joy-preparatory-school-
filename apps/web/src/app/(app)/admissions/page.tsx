'use client'

import { Copy, Search, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ApplicationDialog, EnrollDialog } from '@/components/admissions/application-dialog'
import { CredentialsDialog } from '@/components/admissions/credentials-dialog'
import { fullName, localPhone, STATUS_LABEL, STATUS_TONE, type Application, type ApplicationStatus, type EnrollResult } from '@/components/admissions/shared'
import type { Page } from '@/components/classroom/types'
import { useSetup } from '@/components/classroom/use-setup'
import { Badge, Button, Card, EmptyState, ErrorNote, Loading, PageHeader, Toast } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

const LIMIT = 25
const STATUSES = Object.keys(STATUS_LABEL) as ApplicationStatus[]
const PIPELINE: ApplicationStatus[] = ['submitted', 'under_review', 'interview', 'accepted', 'enrolled', 'rejected']

function Stage({ stage, active, onPick }: { stage: ApplicationStatus; active: boolean; onPick: () => void }) {
  const count = useApi<Page<Application>>('/admissions', { status: stage, limit: 1 })
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={cn(
        'rounded-lg border bg-white px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
        active ? 'border-navy-950 ring-1 ring-navy-950' : 'border-ink-200 hover:border-ink-400',
      )}
    >
      <span className="block text-xl font-semibold tabular-nums text-ink-950">{count.data ? count.data.total : '–'}</span>
      <span className="block truncate text-xs text-ink-500">{STATUS_LABEL[stage]}</span>
    </button>
  )
}

export default function AdmissionsPage() {
  const setup = useSetup()
  const [status, setStatus] = useState('')
  const [classId, setClassId] = useState('')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState<Application | null>(null)
  const [enrolling, setEnrolling] = useState<Application | null>(null)
  const [credentials, setCredentials] = useState<{ result: EnrollResult; name: string } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [rev, setRev] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query.trim())
      setOffset(0)
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  const list = useApi<Page<Application>>('/admissions', { status, class_id: classId, q: search, limit: LIMIT, offset })
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/apply`)
      setToast('Application link copied')
    } catch {
      setToast('Could not copy the link')
    }
  }

  return (
    <>
      <PageHeader
        title="Admissions"
        actions={
          <Button variant="secondary" onClick={copyLink}>
            <Copy className="h-4 w-4" /> Copy application link
          </Button>
        }
      />

      <div key={rev} role="group" aria-label="Pipeline" className="mb-4 grid grid-cols-3 gap-2 lg:grid-cols-6">
        {PIPELINE.map((stage) => (
          <Stage
            key={stage}
            stage={stage}
            active={status === stage}
            onPick={() => {
              setStatus(status === stage ? '' : stage)
              setOffset(0)
            }}
          />
        ))}
      </div>

      <Card>
        <div className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-[1fr_180px_180px]">
          <label className="relative block">
            <span className="sr-only">Search applications</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input pl-9" placeholder="Name, number or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setOffset(0) }}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABEL[s]}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Class</span>
            <select className="input" value={classId} onChange={(e) => { setClassId(e.target.value); setOffset(0) }}>
              <option value="">All classes</option>
              {setup.classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        </div>

        {list.error ? (
          <div className="p-4"><ErrorNote message={list.error} onRetry={() => void list.reload()} /></div>
        ) : list.loading && !list.data ? (
          <Loading rows={5} />
        ) : items.length === 0 ? (
          <EmptyState icon={<UserPlus className="h-6 w-6" />} title="No applications" action={<Button variant="secondary" onClick={copyLink}>Copy application link</Button>} />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-ink-200">
                    <th className="th">Applicant</th>
                    <th className="th">Class</th>
                    <th className="th">Guardian</th>
                    <th className="th">Status</th>
                    <th className="th"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {items.map((a) => (
                    <tr key={a.id}>
                      <td className="td">
                        <p className="font-medium text-ink-950">{fullName(a)}</p>
                        <p className="font-mono text-xs text-ink-500">{a.tracking_number}</p>
                      </td>
                      <td className="td">{setup.classMap.get(a.class_applied_id)?.name ?? '—'}</td>
                      <td className="td">
                        <p>{a.guardian_name}</p>
                        <p className="text-xs text-ink-500">{localPhone(a.guardian_phone)}</p>
                      </td>
                      <td className="td"><Badge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge></td>
                      <td className="td text-right">
                        <Button size="sm" variant="secondary" onClick={() => setOpen(a)} aria-label={`Open ${fullName(a)}`}>Open</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-ink-100 md:hidden">
              {items.map((a) => (
                <li key={a.id}>
                  <button className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left" onClick={() => setOpen(a)}>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink-950">{fullName(a)}</span>
                      <span className="block truncate text-xs text-ink-500">{setup.classMap.get(a.class_applied_id)?.name} · {a.tracking_number}</span>
                    </span>
                    <Badge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-sm text-ink-500">
              <span>{offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <ApplicationDialog
        application={open}
        className={open ? setup.classMap.get(open.class_applied_id)?.name ?? '' : ''}
        onClose={() => setOpen(null)}
        onChanged={(next) => {
          setOpen(next)
          setRev((r) => r + 1)
          void list.reload()
          setToast(`Marked ${STATUS_LABEL[next.status].toLowerCase()}`)
        }}
        onEnroll={(a) => {
          setOpen(null)
          setEnrolling(a)
        }}
      />
      <EnrollDialog
        application={enrolling}
        sections={setup.sections}
        houses={setup.houses}
        onClose={() => setEnrolling(null)}
        onDone={(result, a) => {
          setEnrolling(null)
          setCredentials({ result, name: fullName(a) })
          setRev((r) => r + 1)
          void list.reload()
        }}
      />
      <CredentialsDialog result={credentials?.result ?? null} name={credentials?.name ?? ''} onClose={() => setCredentials(null)} />
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
