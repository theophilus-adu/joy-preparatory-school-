'use client'

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, Card, CardHeader, ConfirmDialog, ErrorNote, Field, Loading, Modal, Segmented } from '@/components/ui'
import { call, useApi } from '@/lib/use-api'
import { formatGHS } from '@/lib/utils'
import { blankToNull, DataBlock, Row, useAction, PupilPicker, type Pupil, type TabProps } from './shared'

export interface RouteRow {
  id: number
  name: string
  description: string | null
  fee_per_term: number
  vehicle: string | null
  driver: string | null
  capacity: number | null
  enrolled: number
}

interface Vehicle {
  id: number
  registration_number: string
  capacity: number
  model: string | null
}

interface Driver {
  id: number
  full_name: string
  phone: string
  license_number: string | null
}

interface Rider {
  enrollment_id: number
  student_id: number
  name: string
  pickup_point: string | null
}

const GHANA_PHONE = /^(\+233|0)\d{9}$/

export const routeNeedsAttention = (r: RouteRow) => !r.vehicle || !r.driver || (r.capacity !== null && r.enrolled >= r.capacity)

function RouteDialog({ route, vehicles, drivers, onClose, onSaved }: { route: RouteRow | null; vehicles: Vehicle[]; drivers: Driver[]; onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [name, setName] = useState(route?.name ?? '')
  const [description, setDescription] = useState(route?.description ?? '')
  const [fee, setFee] = useState(String(route?.fee_per_term ?? 0))
  const [vehicleId, setVehicleId] = useState(() => String(vehicles.find((v) => v.registration_number === route?.vehicle)?.id ?? ''))
  const [driverId, setDriverId] = useState(() => String(drivers.find((d) => d.full_name === route?.driver)?.id ?? ''))

  const save = async () => {
    const amount = Number(fee)
    if (name.trim().length < 2) return setError('Enter the route name.')
    if (!Number.isFinite(amount) || amount < 0) return setError('The fee cannot be negative.')
    const body = { name: name.trim(), description: blankToNull(description), fee_per_term: amount, vehicle_id: vehicleId ? Number(vehicleId) : null, driver_id: driverId ? Number(driverId) : null }
    const result = await run(() => (route ? call('put', `/transport/routes/${route.id}`, body) : call('post', '/transport/routes', body)), route ? 'Route updated' : 'Route added')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title={route ? 'Edit route' : 'New route'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save route'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Row>
          <Field label="Name"><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Fee per term (GHS)"><input className="input tabular-nums" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
          <Field label="Vehicle" optional>
            <select className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
              <option value="">None</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.registration_number} ({v.capacity} seats)</option>)}
            </select>
          </Field>
          <Field label="Driver" optional>
            <select className="input" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
              <option value="">None</option>
              {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
            </select>
          </Field>
        </Row>
        <Field label="Description" optional><input className="input" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} /></Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function VehicleDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [registration, setRegistration] = useState('')
  const [capacity, setCapacity] = useState('')
  const [model, setModel] = useState('')

  const save = async () => {
    const seats = Number(capacity)
    if (registration.trim().length < 3) return setError('Enter the registration number.')
    if (!Number.isInteger(seats) || seats < 1 || seats > 100) return setError('Seats must be between 1 and 100.')
    const result = await run(() => call('post', '/transport/vehicles', { registration_number: registration.trim(), capacity: seats, model: blankToNull(model) }), 'Vehicle added')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title="New vehicle" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save vehicle'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Row>
          <Field label="Registration"><input className="input uppercase" value={registration} maxLength={30} onChange={(e) => setRegistration(e.target.value)} /></Field>
          <Field label="Seats"><input className="input tabular-nums" inputMode="numeric" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></Field>
        </Row>
        <Field label="Model" optional><input className="input" value={model} maxLength={80} onChange={(e) => setModel(e.target.value)} /></Field>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function DriverDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { busy, error, setError, run } = useAction()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [licence, setLicence] = useState('')

  const save = async () => {
    if (name.trim().length < 2) return setError('Enter the driver’s full name.')
    if (!GHANA_PHONE.test(phone.replace(/\s+/g, ''))) return setError('Enter a 10-digit Ghana phone number.')
    const result = await run(() => call('post', '/transport/drivers', { full_name: name.trim(), phone: phone.replace(/\s+/g, ''), license_number: blankToNull(licence) }), 'Driver added')
    if (result.ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <Modal open onClose={onClose} title="New driver" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button write onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save driver'}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save() }}>
        {error && <ErrorNote message={error} />}
        <Field label="Full name"><input className="input" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></Field>
        <Row>
          <Field label="Phone"><input className="input" inputMode="tel" value={phone} maxLength={16} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label="Licence number" optional><input className="input" value={licence} maxLength={40} onChange={(e) => setLicence(e.target.value)} /></Field>
        </Row>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

function RidersDialog({ route, pupils, onClose, onChanged }: { route: RouteRow; pupils: Pupil[]; onClose: () => void; onChanged: () => void }) {
  const riders = useApi<Rider[]>(`/transport/routes/${route.id}/students`)
  const { busy, error, setError, run } = useAction()
  const [pupil, setPupil] = useState<Pupil | null>(null)
  const [pickup, setPickup] = useState('')
  const [removing, setRemoving] = useState<Rider | null>(null)

  const enroll = async () => {
    if (!pupil) return setError('Choose the pupil.')
    const result = await run(() => call('post', '/transport/enrollments', { student_id: pupil.id, route_id: route.id, pickup_point: blankToNull(pickup) }), 'Pupil added to the route')
    if (result.ok) {
      setPupil(null)
      setPickup('')
      void riders.reload()
      onChanged()
    }
  }

  const remove = async () => {
    if (!removing) return
    const result = await run(() => call('delete', `/transport/enrollments/${removing.enrollment_id}`), 'Pupil removed')
    if (!result.ok) return
    setRemoving(null)
    void riders.reload()
    onChanged()
  }

  return (
    <>
    <Modal open onClose={onClose} title={route.name} wide>
      <div className="space-y-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void enroll() }}>
          {error && <ErrorNote message={error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <PupilPicker label="Add a pupil" pupils={pupils} value={pupil} onChange={setPupil} />
            <Field label="Pick-up point" optional><input className="input" value={pickup} maxLength={120} onChange={(e) => setPickup(e.target.value)} /></Field>
          </div>
          <Button write type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add to route'}</Button>
        </form>
        {riders.loading && !riders.data ? (
          <Loading rows={2} />
        ) : riders.error ? (
          <ErrorNote message={riders.error} onRetry={riders.reload} />
        ) : (riders.data ?? []).length === 0 ? (
          <p className="text-sm text-ink-500">No riders on this route.</p>
        ) : (
          <ul className="divide-y divide-ink-100 rounded-md border border-ink-200">
            {(riders.data ?? []).map((r) => (
              <li key={r.enrollment_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 truncate text-ink-950">{r.name} {r.pickup_point && <span className="text-ink-500">· {r.pickup_point}</span>}</span>
                <Button variant="ghost" size="sm" onClick={() => setRemoving(r)}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
    <ConfirmDialog open={removing !== null} danger title="Remove from route?" confirmLabel="Remove" onConfirm={remove} onCancel={() => setRemoving(null)}>
      <p className="text-sm text-ink-700">{removing?.name} will no longer ride {route.name}.</p>
    </ConfirmDialog>
    </>
  )
}

export function TransportTab({ directory, onChanged }: TabProps) {
  const [view, setView] = useState<'routes' | 'vehicles' | 'drivers'>('routes')
  const routes = useApi<RouteRow[]>('/transport/routes')
  const vehicles = useApi<Vehicle[]>('/transport/vehicles')
  const drivers = useApi<Driver[]>('/transport/drivers')
  const [dialog, setDialog] = useState<'route' | 'vehicle' | 'driver' | null>(null)
  const [editing, setEditing] = useState<RouteRow | null>(null)
  const [riders, setRiders] = useState<RouteRow | null>(null)

  const refresh = () => {
    void routes.reload()
    void vehicles.reload()
    void drivers.reload()
    onChanged()
  }

  const addLabel = view === 'routes' ? 'New route' : view === 'vehicles' ? 'New vehicle' : 'New driver'
  const openAdd = () => {
    setEditing(null)
    setDialog(view === 'routes' ? 'route' : view === 'vehicles' ? 'vehicle' : 'driver')
  }
  const active = view === 'routes' ? routes : view === 'vehicles' ? vehicles : drivers
  const rows = active.data ?? []

  return (
    <Card>
      <CardHeader
        title="Transport"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented value={view} onChange={setView} options={[['routes', 'Routes'], ['vehicles', 'Vehicles'], ['drivers', 'Drivers']]} />
            <Button onClick={openAdd}><Plus className="h-4 w-4" /> {addLabel}</Button>
          </div>
        }
      />
      <DataBlock loading={active.loading && !active.data} error={active.error} onRetry={active.reload} empty={rows.length === 0 ? { title: `No ${view} yet`, action: <Button onClick={openAdd}>{addLabel}</Button> } : null}>
        <div className="overflow-x-auto">
          {view === 'routes' && (
            <table className="w-full">
              <thead><tr className="border-y border-ink-200 bg-ink-50"><th className="th">Route</th><th className="th">Vehicle</th><th className="th">Driver</th><th className="th text-right">Riders</th><th className="th text-right">Fee / term</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(routes.data ?? []).map((r) => (
                  <tr key={r.id}>
                    <td className="td font-medium text-ink-950">{r.name}</td>
                    <td className="td">{r.vehicle ?? <Badge tone="amber">No vehicle</Badge>}</td>
                    <td className="td">{r.driver ?? <Badge tone="amber">No driver</Badge>}</td>
                    <td className="td text-right tabular-nums">{r.enrolled}{r.capacity !== null && ` / ${r.capacity}`} {r.capacity !== null && r.enrolled >= r.capacity && <Badge tone="red" className="ml-2">Full</Badge>}</td>
                    <td className="td text-right tabular-nums">{formatGHS(r.fee_per_term)}</td>
                    <td className="td text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" size="sm" onClick={() => setRiders(r)}>Riders</Button>
                        <Button variant="ghost" size="sm" onClick={() => { setEditing(r); setDialog('route') }}>Edit</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {view === 'vehicles' && (
            <table className="w-full">
              <thead><tr className="border-y border-ink-200 bg-ink-50"><th className="th">Registration</th><th className="th">Model</th><th className="th text-right">Seats</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(vehicles.data ?? []).map((v) => (
                  <tr key={v.id}><td className="td font-medium text-ink-950">{v.registration_number}</td><td className="td">{v.model ?? '—'}</td><td className="td text-right tabular-nums">{v.capacity}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {view === 'drivers' && (
            <table className="w-full">
              <thead><tr className="border-y border-ink-200 bg-ink-50"><th className="th">Name</th><th className="th">Phone</th><th className="th">Licence</th></tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(drivers.data ?? []).map((d) => (
                  <tr key={d.id}><td className="td font-medium text-ink-950">{d.full_name}</td><td className="td tabular-nums">{d.phone}</td><td className="td">{d.license_number ?? '—'}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </DataBlock>
      {dialog === 'route' && <RouteDialog route={editing} vehicles={vehicles.data ?? []} drivers={drivers.data ?? []} onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === 'vehicle' && <VehicleDialog onClose={() => setDialog(null)} onSaved={refresh} />}
      {dialog === 'driver' && <DriverDialog onClose={() => setDialog(null)} onSaved={refresh} />}
      {riders && <RidersDialog route={riders} pupils={directory.pupils} onClose={() => setRiders(null)} onChanged={refresh} />}
    </Card>
  )
}
