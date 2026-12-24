'use client'

import { CheckCheck, Plus, ShieldCheck, UserCog, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Segmented, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import type { ManagedUser, WaiverRequest } from '@/lib/types'
import { formatDate, formatGHS, invoicePeriod } from '@/lib/utils'

export default function UsersPage() {
  const { data, user, addManagedUser, toggleManagedUser, resetAccountLogin, decideWaiver } = useStore()
  const [tab, setTab] = useState<'waivers' | 'accounts'>('waivers')
  const [rejecting, setRejecting] = useState<WaiverRequest | null>(null)
  const [adding, setAdding] = useState(false)
  const [resetting, setResetting] = useState<ManagedUser | null>(null)
  const [draft, setDraft] = useState({ name: '', email: '', role: 'headteacher' as 'headteacher' | 'accountant' })
  const [toast, setToast] = useState<string | null>(null)

  const pending = data.waivers.filter((w) => w.status === 'pending')
  const decided = data.waivers.filter((w) => w.status !== 'pending')
  const studentName = (id: string) => {
    const s = data.students.find((x) => x.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  const period = (invoiceId: string) => {
    const invoice = data.invoices.find((i) => i.id === invoiceId)
    return invoice ? invoicePeriod(invoice, data.school) : ''
  }

  if (!user) return null

  return (
    <>
      <PageHeader
        title="Accounts & waivers"
        description="Executive controls: decide concessions and manage administrative accounts"
        actions={<Badge tone={pending.length ? 'amber' : 'green'} dot>{pending.length ? `${pending.length} waivers pending` : 'No pending waivers'}</Badge>}
      />

      <div className="mb-6">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            ['waivers', 'Waiver decisions'],
            ['accounts', 'Administrative accounts'],
          ]}
        />
      </div>

      {tab === 'waivers' && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Awaiting your decision" description="Approved waivers are applied to the student's invoice balance" />
            {pending.length === 0 ? (
              <EmptyState icon={<ShieldCheck className="h-6 w-6" />} title="No waivers pending" description="Requests from the Accountant will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-ink-100">
                  <thead className="bg-ink-50">
                    <tr>
                      <th className="th">Student</th>
                      <th className="th text-right">Amount</th>
                      <th className="th">Reason</th>
                      <th className="th text-right">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {pending.map((w) => (
                      <tr key={w.id}>
                        <td className="td">
                          <span className="block font-medium text-ink-950">{studentName(w.studentId)}</span>
                          <span className="block text-xs text-ink-500">{period(w.invoiceId) ? `${period(w.invoiceId)} · ` : ''}Requested {formatDate(w.requestedAt)}</span>
                        </td>
                        <td className="td whitespace-nowrap text-right tabular-nums">{formatGHS(w.amount)}</td>
                        <td className="td text-sm text-ink-700">{w.reason}</td>
                        <td className="td whitespace-nowrap text-right">
                          <Button size="sm" variant="secondary" onClick={() => setRejecting(w)}><XCircle className="h-3.5 w-3.5" /> Reject</Button>
                          <Button size="sm" className="ml-2" onClick={async () => { if (await decideWaiver(w.id, 'approved')) setToast('Waiver approved and applied to the invoice') }} write>
                            <CheckCheck className="h-3.5 w-3.5" /> Approve
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <Card>
            <CardHeader title="Decision history" description="Recorded in the audit log" />
            {decided.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-500">No decisions yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100 px-4 pb-3">
                {decided.map((w) => (
                  <li key={w.id} className="py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-800">{studentName(w.studentId)}</span>
                      <Badge tone={w.status === 'approved' ? 'green' : 'gray'} className="capitalize">{w.status}</Badge>
                    </div>
                    <p className="text-xs text-ink-500">{formatGHS(w.amount)} · {w.decidedBy ?? '—'} · {w.decidedAt ? formatDate(w.decidedAt) : ''}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Administrative accounts" description="Headteacher and Accountant access" action={
              <Button size="sm" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" /> Add account</Button>
            } />
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Name</th>
                    <th className="th">Email</th>
                    <th className="th">Role</th>
                    <th className="th">Status</th>
                    <th className="th text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {data.managedUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="td font-medium text-ink-950">{u.name}</td>
                      <td className="td text-sm text-ink-700">{u.email}</td>
                      <td className="td text-sm capitalize text-ink-700">{u.role}</td>
                      <td className="td">{u.status === 'active' ? <span className="text-sm text-ink-600">Active</span> : <Badge tone="red">Suspended</Badge>}</td>
                      <td className="td text-right">
                        <Button size="sm" variant="secondary" className="mr-2" onClick={() => setResetting(u)}>Reset password</Button>
                        <Button size="sm" variant="secondary" onClick={async () => { if (await toggleManagedUser(u.id)) setToast(u.status === 'active' ? 'Account suspended' : 'Account reactivated') }} write>
                          {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card>
            <CardHeader title="Access policy" description="Who manages whom" />
            <div className="space-y-3 px-5 pb-5 text-sm leading-relaxed text-ink-600">
              <p><strong className="text-ink-950">Proprietor</strong> — executive analytics, curriculum, waiver decisions, administrative accounts, audit log and term-lock override.</p>
              <p><strong className="text-ink-950">Headteacher</strong> — academics, curriculum, staff and teacher allocations, marksheet and report approvals. Managed here.</p>
              <p><strong className="text-ink-950">Accountant</strong> — fee ledger, receipts, expenses and waiver requests. Managed here.</p>
              <p><strong className="text-ink-950">Teachers</strong> — only assigned classes and subjects, managed by the Headteacher on the Allocations page.</p>
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject waiver request?"
        description="The invoice balance will stay unchanged and the decision will be logged."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" onClick={async () => { if (rejecting && !(await decideWaiver(rejecting.id, 'rejected'))) return; setRejecting(null); setToast('Waiver rejected') }} write>Reject request</Button>
          </>
        }
      >
        {rejecting && (
          <p className="text-sm text-ink-600">
            {studentName(rejecting.studentId)} · {formatGHS(rejecting.amount)} — {rejecting.reason}
          </p>
        )}
      </Modal>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add administrative account"
        description="Only Headteacher and Accountant accounts can be created here."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
            <Button
              write
              disabled={!draft.name.trim() || !draft.email.trim()}
              onClick={async () => {
                if (!(await addManagedUser(draft))) return
                setAdding(false)
                setDraft({ name: '', email: '', role: 'headteacher' })
                setToast('Administrative account added')
              }}
            >
              <UserCog className="h-4 w-4" /> Add account
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name"><input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
          <Field label="Email"><input type="email" className="input" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></Field>
          <Field label="Role">
            <select className="input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as 'headteacher' | 'accountant' })}>
              <option value="headteacher">Headteacher</option>
              <option value="accountant">Accountant</option>
            </select>
          </Field>
        </div>
      </Modal>
      <ConfirmDialog
        open={resetting !== null}
        title={`Reset the password for ${resetting?.name ?? ''}?`}
        confirmLabel="Reset password"
        danger
        onCancel={() => setResetting(null)}
        onConfirm={async () => {
          if (resetting) await resetAccountLogin(resetting.id)
          setResetting(null)
        }}
      >
        <p className="text-sm text-ink-700">
          They are signed out everywhere. You will see a new temporary password once: write it down and give it to them.
        </p>
      </ConfirmDialog>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
