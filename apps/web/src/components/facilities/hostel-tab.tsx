'use client'

import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, ErrorNote, Field, Modal } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { DataBlock, Row, SearchBox, useAction, PupilPicker, type Pupil, type TabProps, ProgressBar } from './shared'

export interface Occupancy {
  hostel_id: number
  hostel: string
  gender: 'male' | 'female' | null
  beds: number
  occupied: number
  rooms: { room_id: number; room: string; beds: number; occupied: number; free: number }[]
}

interface Resident {
  allocation_id: number
  student_id: number
  name: string
  index_number: string
  hostel: string
  room: string
  bed: number
}

const GENDER_LABEL = { male: 'Boys', female: 'Girls' } as const

function HostelDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [name, setName] = useState('')
  const [gender, setGender] = useState('')

  const save = async () => {
    if (name.trim().length < 2) return setError('Enter the hostel name.')
    const result = await run(() => call('post', '/admin/hostels', { name: name.trim(), gender: gender || null }), 'Hostel added')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title="New hostel" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save hostel'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Name"><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="For" optional>
          <select className="input" value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">Boys and girls</option>
            <option value="male">Boys</option>
            <option value="female">Girls</option>
          </select>
        </Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function RoomDialog({ hostels, onClose, onSaved }: { hostels: Occupancy[]; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [hostelId, setHostelId] = useState(hostels[0] ? String(hostels[0].hostel_id) : '')
  const [name, setName] = useState('')
  const [beds, setBeds] = useState('4')

  const save = async () => {
    const count = Number(beds)
    if (!hostelId) return setError('Choose the hostel.')
    if (!name.trim()) return setError('Enter the room name.')
    if (!Number.isInteger(count) || count < 1 || count > 60) return setError('Beds must be between 1 and 60.')
    const result = await run(() => call('post', `/admin/hostels/${hostelId}/rooms`, { name: name.trim(), beds: count }), 'Room added')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title="New room" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save room'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Hostel">
          <select className="input" value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
            {hostels.map((h) => <option key={h.hostel_id} value={h.hostel_id}>{h.hostel}</option>)}
          </select>
        </Field>
        <Row>
          <Field label="Room"><input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Beds"><input className="input tabular-nums" inputMode="numeric" value={beds} onChange={(e) => setBeds(e.target.value)} /></Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function AllocateDialog({ occupancy, residents, pupils, onClose, onSaved }: { occupancy: Occupancy[]; residents: Resident[]; pupils: Pupil[]; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [pupil, setPupil] = useState<Pupil | null>(null)
  const [roomId, setRoomId] = useState('')
  const [bed, setBed] = useState('')
  const housed = useMemo(() => new Set(residents.map((r) => r.student_id)), [residents])

  const hostelOf = (id: string) => occupancy.find((h) => h.rooms.some((r) => String(r.room_id) === id))
  const roomOf = (id: string) => occupancy.flatMap((h) => h.rooms).find((r) => String(r.room_id) === id)
  const chosenHostel = hostelOf(roomId)
  const chosenRoom = roomOf(roomId)
  const takenBeds = new Set(residents.filter((r) => r.hostel === chosenHostel?.hostel && r.room === chosenRoom?.room).map((r) => r.bed))
  const freeBeds = chosenRoom ? Array.from({ length: chosenRoom.beds }, (_, i) => i + 1).filter((n) => !takenBeds.has(n)) : []

  const save = async () => {
    if (!pupil) return setError('Choose the pupil.')
    if (!roomId) return setError('Choose a room.')
    if (!bed) return setError('Choose a bed.')
    const hostel = hostelOf(roomId)
    if (hostel?.gender && hostel.gender !== pupil.gender) return setError(`${hostel.hostel} is for ${GENDER_LABEL[hostel.gender].toLowerCase()} only.`)
    const result = await run(() => call('post', '/hostel/allocations', { student_id: pupil.id, room_id: Number(roomId), bed_number: Number(bed) }), 'Bed allocated')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title="Allocate a bed" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Allocate'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <PupilPicker label="Pupil" pupils={pupils} value={pupil} onChange={setPupil} accept={(p) => !housed.has(p.id)} />
        <Row>
          <Field label="Room">
            <select className="input" value={roomId} onChange={(e) => { setRoomId(e.target.value); setBed('') }}>
              <option value="">Choose…</option>
              {occupancy.map((h) => (
                <optgroup key={h.hostel_id} label={h.hostel}>
                  {h.rooms.filter((r) => r.free > 0).map((r) => <option key={r.room_id} value={r.room_id}>{r.room} ({r.free} free)</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Bed">
            <select className="input" value={bed} disabled={!roomId} onChange={(e) => setBed(e.target.value)}>
              <option value="">Choose…</option>
              {freeBeds.map((n) => <option key={n} value={n}>Bed {n}</option>)}
            </select>
          </Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

export function HostelTab({ directory, onChanged, isManager }: TabProps) {
  const occupancy = useApi<Occupancy[]>('/hostel/occupancy')
  const residents = useApi<Resident[]>('/hostel/residents')
  const [q, setQ] = useState('')
  const [hostelFilter, setHostelFilter] = useState('')
  const [dialog, setDialog] = useState<'allocate' | 'hostel' | 'room' | null>(null)
  const [vacating, setVacating] = useState<Resident | null>(null)
  const [vacateError, setVacateError] = useState('')
  const { run } = useAction()

  const refresh = () => {
    void occupancy.reload()
    void residents.reload()
    onChanged()
  }

  const vacate = async () => {
    if (!vacating) return
    const result = await run(() => call('post', `/hostel/allocations/${vacating.allocation_id}/vacate`), 'Bed vacated')
    if (!result.ok) return setVacateError(result.message)
    setVacating(null)
    setVacateError('')
    refresh()
  }

  const hostels = occupancy.data ?? []
  const shown = (residents.data ?? []).filter(
    (r) => (!hostelFilter || r.hostel === hostelFilter) && (!q.trim() || `${r.name} ${r.index_number}`.toLowerCase().includes(q.trim().toLowerCase())),
  )

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Occupancy"
          action={
            <div className="flex flex-wrap gap-2">
              {isManager && <Button variant="secondary" onClick={() => setDialog('hostel')}>New hostel</Button>}
              {isManager && hostels.length > 0 && <Button variant="secondary" onClick={() => setDialog('room')}>New room</Button>}
              <Button onClick={() => setDialog('allocate')} disabled={hostels.length === 0}><Plus className="h-4 w-4" /> Allocate bed</Button>
            </div>
          }
        />
        <DataBlock
          loading={occupancy.loading && !occupancy.data}
          error={occupancy.error}
          onRetry={occupancy.reload}
          empty={hostels.length === 0 ? { title: 'No hostels set up', action: isManager ? <Button onClick={() => setDialog('hostel')}>New hostel</Button> : undefined } : null}
        >
          <div className="grid gap-4 px-5 pb-5 md:grid-cols-2">
            {hostels.map((h) => (
              <div key={h.hostel_id} className="rounded-xl border border-ink-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink-950">{h.hostel}</p>
                  {h.gender && <Badge>{GENDER_LABEL[h.gender]}</Badge>}
                </div>
                <p className="mt-1 text-sm tabular-nums text-ink-600">{h.occupied} of {h.beds} beds taken</p>
                <div className="mt-2"><ProgressBar value={h.occupied} max={h.beds} tone={h.beds > 0 && h.occupied === h.beds ? 'red' : undefined} /></div>
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {h.rooms.map((r) => (
                    <li key={r.room_id} className="flex justify-between text-ink-700">
                      <span>{r.room}</span>
                      <span className="tabular-nums text-ink-500">{r.occupied}/{r.beds}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </DataBlock>
      </Card>

      <Card>
        <CardHeader
          title="Residents"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SearchBox value={q} onChange={setQ} label="Search residents" />
              <select className="input w-auto" aria-label="Hostel" value={hostelFilter} onChange={(e) => setHostelFilter(e.target.value)}>
                <option value="">All hostels</option>
                {hostels.map((h) => <option key={h.hostel_id} value={h.hostel}>{h.hostel}</option>)}
              </select>
            </div>
          }
        />
        <DataBlock
          loading={residents.loading && !residents.data}
          error={residents.error}
          onRetry={residents.reload}
          empty={shown.length === 0 ? { title: 'No residents to show' } : null}
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-y border-ink-200 bg-ink-50"><th className="th">Pupil</th><th className="th">ID</th><th className="th">Hostel</th><th className="th">Room</th><th className="th text-right">Bed</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {shown.map((r) => (
                  <tr key={r.allocation_id}>
                    <td className="td font-medium text-ink-950">{r.name}</td>
                    <td className="td tabular-nums">{r.index_number}</td>
                    <td className="td">{r.hostel}</td>
                    <td className="td">{r.room}</td>
                    <td className="td text-right tabular-nums">{r.bed}</td>
                    <td className="td text-right"><Button variant="ghost" size="sm" onClick={() => setVacating(r)}>Vacate</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataBlock>
      </Card>

      {dialog === 'hostel' && <HostelDialog onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === 'room' && <RoomDialog hostels={hostels} onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === 'allocate' && <AllocateDialog occupancy={hostels} residents={residents.data ?? []} pupils={directory.pupils} onClose={() => setDialog(null)} onSaved={refresh} />}
      <ConfirmDialog
        open={vacating !== null}
        danger
        title="Vacate this bed?"
        confirmLabel="Vacate bed"
        onConfirm={vacate}
        onCancel={() => { setVacating(null); setVacateError('') }}
      >
        <p className="text-sm text-ink-700">{vacating?.name} will no longer be assigned to {vacating?.hostel}, {vacating?.room}, bed {vacating?.bed}.</p>
        {vacateError && <div className="mt-3"><ErrorNote message={vacateError} /></div>}
      </ConfirmDialog>
    </div>
  )
}
