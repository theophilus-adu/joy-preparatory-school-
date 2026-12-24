'use client'

import { KeyRound, Pencil, Phone, Plus, RotateCcw, Search, UserX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Toast, useBusy } from '@/components/ui'
import { SalaryLine, SalaryModal } from '@/components/staff-salary'
import { hasPermission } from '@/lib/rbac'
import { useStore } from '@/lib/store'
import type { Staff } from '@/lib/types'
import { formatGHS, hasLeft, todayISO } from '@/lib/utils'

type Draft = Omit<Staff, 'id' | 'staffId' | 'status' | 'canReset'>

type StaffAction = { kind: 'reset' | 'left' | 'back'; member: Staff }

const POSITIONS = ['Class Teacher', 'Subject Teacher', 'Headteacher', 'Assistant Headteacher', 'Accountant', 'Administrator', 'Librarian', 'School Nurse', 'Security', 'Cleaner', 'Driver']
const DEPARTMENTS = ['Early Years', 'Primary', 'JHS', 'Administration', 'Finance', 'Academic', 'Health', 'Support']

export default function StaffPage() {
  const { data, user, addStaff, updateStaff, resetStaffLogin, setStaffStatus, refresh } = useStore()
  const [query, setQuery] = useState('')
  const [dept, setDept] = useState('')
  const [editing, setEditing] = useState<Staff | 'new' | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [salaryFor, setSalaryFor] = useState<Staff | null>(null)
  const [action, setAction] = useState<StaffAction | null>(null)
  const isOwner = user?.role === 'proprietor'
  const canManage = hasPermission(user, 'staff.manage')
  const working = data.staff.filter((s) => !hasLeft(s)).length
  const left = data.staff.length - working

  const classOf = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of data.classes) if (c.teacherId) m.set(c.teacherId, c.name)
    return m
  }, [data.classes])

  const filtered = data.staff
    .filter((s) => !dept || s.department === dept)
    .filter((s) => {
      const q = query.trim().toLowerCase()
      return !q || `${s.firstName} ${s.lastName} ${s.staffId} ${s.position} ${s.phone}`.toLowerCase().includes(q)
    })
    .sort((a, b) => Number(hasLeft(a)) - Number(hasLeft(b)))

  const teaches = (id: string) => classOf.has(id) || data.assignments.some((a) => a.staffId === id)

  const runAction = async () => {
    if (!action) return
    const { kind, member } = action
    if (kind === 'reset') await resetStaffLogin(member.id)
    else if (await setStaffStatus(member.id, kind === 'left' ? 'left' : 'active')) {
      setToast(kind === 'left' ? `${member.firstName} ${member.lastName} marked as left` : `${member.firstName} ${member.lastName} is back`)
    }
    setAction(null)
  }

  return (
    <>
      <PageHeader
        title="Staff"
        description={`${working} staff member${working === 1 ? '' : 's'}${left ? ` · ${left} left` : ''}`}
        actions={
          canManage && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> Add staff
            </Button>
          )
        }
      />

      <Card className="mb-6">
        <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input className="input pl-9" placeholder="Search name, ID, position or phone…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="input sm:w-48" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState title="No staff found" />
        </Card>
      ) : (
        <>
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-ink-100">
                <thead className="bg-ink-50">
                  <tr>
                    <th className="th">Name</th>
                    <th className="th">Department</th>
                    <th className="th">Phone</th>
                    <th className="th hidden xl:table-cell">Email</th>
                    {isOwner && <th className="th text-right">Monthly salary</th>}
                    <th className="th w-12 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {filtered.map((s) => (
                    <tr key={s.id}>
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <Avatar first={s.firstName} last={s.lastName} size="sm" />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-medium text-ink-950">
                              <span className="truncate">{s.firstName} {s.lastName}</span>
                              {hasLeft(s) && <Badge tone="red">Left</Badge>}
                            </p>
                            <p className="truncate text-xs text-ink-500">{s.position}{classOf.get(s.id) ? ` · ${classOf.get(s.id)}` : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="td whitespace-nowrap text-sm text-ink-700">{s.department}</td>
                      <td className="td whitespace-nowrap text-sm tabular-nums">
                        <a href={`tel:${s.phone}`} className="text-ink-700 hover:underline">{s.phone}</a>
                      </td>
                      <td className="td hidden max-w-[16rem] truncate text-sm xl:table-cell" title={s.email}>
                        <a href={`mailto:${s.email}`} className="text-ink-700 hover:underline">{s.email}</a>
                      </td>
                      {isOwner && (
                        <td className="td whitespace-nowrap text-right">
                          <button onClick={() => setSalaryFor(s)} className="-my-2 inline-flex min-h-10 items-center text-sm font-semibold tabular-nums text-ink-950 underline-offset-4 hover:underline" aria-label={`Set salary for ${s.firstName}`}>
                            {s.baseSalary ? formatGHS(s.baseSalary) : 'Set'}
                          </button>
                        </td>
                      )}
                      <td className="td whitespace-nowrap text-right">
                        {s.canReset && !hasLeft(s) && (
                          <button onClick={() => setAction({ kind: 'reset', member: s })} className={ICON_BUTTON} aria-label={`Reset password for ${s.firstName} ${s.lastName}`} title="Reset password">
                            <KeyRound className="h-4 w-4" />
                          </button>
                        )}
                        {s.canReset && (
                          <button
                            onClick={() => setAction({ kind: hasLeft(s) ? 'back' : 'left', member: s })}
                            className={ICON_BUTTON}
                            aria-label={hasLeft(s) ? `Bring back ${s.firstName} ${s.lastName}` : `Mark ${s.firstName} ${s.lastName} as left`}
                            title={hasLeft(s) ? 'Bring back' : 'Mark as left'}
                          >
                            {hasLeft(s) ? <RotateCcw className="h-4 w-4" /> : <UserX className="h-4 w-4" />}
                          </button>
                        )}
                        {canManage && (
                          <button onClick={() => setEditing(s)} className={ICON_BUTTON} aria-label={`Edit ${s.firstName}`} title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <ul className="space-y-3 md:hidden">
            {filtered.map((s) => (
              <li key={s.id}>
                <Card className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar first={s.firstName} last={s.lastName} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-semibold text-ink-950">
                        <span className="truncate">{s.firstName} {s.lastName}</span>
                        {hasLeft(s) && <Badge tone="red">Left</Badge>}
                      </p>
                      <p className="truncate text-sm text-ink-500">{s.position} · {s.department}{classOf.get(s.id) ? ` · ${classOf.get(s.id)}` : ''}</p>
                      <a href={`tel:${s.phone}`} className="mt-1.5 inline-flex min-h-[28px] items-center gap-2 text-sm tabular-nums text-ink-700">
                        <Phone className="h-4 w-4 text-ink-400" /> {s.phone}
                      </a>
                    </div>
                    {canManage && (
                      <button onClick={() => setEditing(s)} className="-mr-1 -mt-1 rounded-lg p-2.5 text-ink-400 hover:bg-ink-100 hover:text-ink-800" aria-label={`Edit ${s.firstName}`}>
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {s.canReset && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {!hasLeft(s) && (
                        <Button size="sm" variant="secondary" onClick={() => setAction({ kind: 'reset', member: s })}>
                          <KeyRound className="h-3.5 w-3.5" /> Reset password
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setAction({ kind: hasLeft(s) ? 'back' : 'left', member: s })}>
                        {hasLeft(s) ? 'Bring back' : 'Mark as left'}
                      </Button>
                    </div>
                  )}
                  {isOwner && <SalaryLine member={s} onEdit={() => setSalaryFor(s)} />}
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <StaffModal
          initial={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={async (d) => {
            if (editing === 'new') {
              if (!(await addStaff(d))) return
              setToast(`${d.firstName} ${d.lastName} added`)
            } else {
              if (!(await updateStaff(editing.id, d))) return
              setToast('Staff record updated')
            }
            setEditing(null)
          }}
        />
      )}
      <ConfirmDialog
        open={action !== null}
        title={
          action?.kind === 'reset'
            ? `Reset the password for ${action.member.firstName} ${action.member.lastName}?`
            : action?.kind === 'left'
              ? `Has ${action.member.firstName} ${action.member.lastName} left the school?`
              : `Bring back ${action?.member.firstName ?? ''} ${action?.member.lastName ?? ''}?`
        }
        confirmLabel={action?.kind === 'reset' ? 'Reset password' : action?.kind === 'left' ? 'Mark as left' : 'Bring back'}
        danger={action?.kind !== 'back'}
        onConfirm={runAction}
        onCancel={() => setAction(null)}
      >
        <p className="text-sm text-ink-700">
          {action?.kind === 'reset'
            ? 'They are signed out everywhere. You will see a new temporary password once: write it down and give it to them.'
            : action?.kind === 'left'
              ? `They cannot sign in any more. Their records stay.${teaches(action.member.id) ? ' Their classes and subjects will have no teacher: choose new ones on Allocations.' : ''}`
              : 'They can sign in again with their old password. If they forgot it, reset it.'}
        </p>
      </ConfirmDialog>
      {salaryFor && (
        <SalaryModal
          member={salaryFor}
          onClose={() => setSalaryFor(null)}
          onSaved={() => {
            setSalaryFor(null)
            setToast('Salary saved')
            void refresh()
          }}
        />
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}

const ICON_BUTTON = 'rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-800'

function StaffModal({ initial, onClose, onSave }: { initial?: Staff; onClose: () => void; onSave: (d: Draft) => void | Promise<void> }) {
  const [d, setD] = useState<Draft>(
    initial
      ? (({ id: _i, staffId: _s, status: _st, canReset: _c, ...rest }) => rest)(initial)
      : { firstName: '', lastName: '', gender: 'Female', position: 'Class Teacher', department: 'Primary', phone: '', email: '', joinedOn: todayISO() },
  )
  const [busy, run] = useBusy()
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? 'Edit staff member' : 'Add staff member'}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="staff-form" disabled={busy} write>
            Save
          </Button>
        </>
      }
    >
      <form
        id="staff-form"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => onSave(d))
        }}
      >
        <Field label="First name">
          <input className="input" value={d.firstName} onChange={(e) => set('firstName', e.target.value)} required />
        </Field>
        <Field label="Surname">
          <input className="input" value={d.lastName} onChange={(e) => set('lastName', e.target.value)} required />
        </Field>
        <Field label="Gender">
          <select className="input" value={d.gender} onChange={(e) => set('gender', e.target.value as Staff['gender'])}>
            <option>Female</option>
            <option>Male</option>
          </select>
        </Field>
        <Field label="Date joined">
          <input type="date" className="input" value={d.joinedOn} onChange={(e) => set('joinedOn', e.target.value)} required />
        </Field>
        <Field label="Position">
          <select className="input" value={d.position} onChange={(e) => set('position', e.target.value)}>
            {POSITIONS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
        <Field label="Department">
          <select className="input" value={d.department} onChange={(e) => set('department', e.target.value)}>
            {DEPARTMENTS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
        <Field label="Phone">
          <input className="input" inputMode="tel" pattern="0\d{9}" title="10-digit number starting with 0" value={d.phone} onChange={(e) => set('phone', e.target.value.replace(/\s/g, ''))} required />
        </Field>
        <Field label="Email">
          <input type="email" className="input" value={d.email} onChange={(e) => set('email', e.target.value)} required />
        </Field>
      </form>
    </Modal>
  )
}
