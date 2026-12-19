'use client'

import { useMemo, useState } from 'react'
import { AssetsTab } from '@/components/facilities/assets-tab'
import { CanteenTab } from '@/components/facilities/canteen-tab'
import { HostelTab, type Occupancy } from '@/components/facilities/hostel-tab'
import { InventoryTab } from '@/components/facilities/inventory-tab'
import { LibraryTab } from '@/components/facilities/library-tab'
import { usePupilDirectory, useIsManager } from '@/components/facilities/shared'
import { routeNeedsAttention, TransportTab, type RouteRow } from '@/components/facilities/transport-tab'
import { PageHeader, StatCard, Tabs } from '@/components/ui'
import { useApi } from '@/lib/use-api'

type TabKey = 'inventory' | 'assets' | 'library' | 'hostel' | 'transport' | 'canteen'

const ALL_TABS: { key: TabKey; label: string }[] = [
  { key: 'inventory', label: 'Stock' },
  { key: 'assets', label: 'Assets' },
  { key: 'library', label: 'Library' },
  { key: 'hostel', label: 'Hostel' },
  { key: 'transport', label: 'Transport' },
  { key: 'canteen', label: 'Canteen' },
]

export default function FacilitiesPage() {
  const isManager = useIsManager()
  const tabs = isManager ? ALL_TABS : ALL_TABS.filter((t) => t.key === 'library')
  const [tab, setTab] = useState<TabKey>(isManager ? 'inventory' : 'library')
  const directory = usePupilDirectory()

  const lowStock = useApi<unknown[]>(isManager ? '/inventory/items' : null, { low_stock: true })
  const overdue = useApi<unknown[]>('/library/loans', { overdue_only: true })
  const occupancy = useApi<Occupancy[]>(isManager ? '/hostel/occupancy' : null)
  const routes = useApi<RouteRow[]>(isManager ? '/transport/routes' : null)

  const onChanged = () => {
    void lowStock.reload()
    void overdue.reload()
    void occupancy.reload()
    void routes.reload()
  }

  const hostelPct = useMemo(() => {
    const rows = occupancy.data ?? []
    const beds = rows.reduce((sum, h) => sum + h.beds, 0)
    const used = rows.reduce((sum, h) => sum + h.occupied, 0)
    return beds > 0 ? Math.round((used * 100) / beds) : null
  }, [occupancy.data])

  const attention = (routes.data ?? []).filter(routeNeedsAttention).length
  const low = lowStock.data?.length ?? 0
  const late = overdue.data?.length ?? 0
  const props = { directory, onChanged, isManager }

  return (
    <div>
      <PageHeader title="Facilities" />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isManager && <StatCard label="Low stock items" value={lowStock.data ? low : '—'} tone={low > 0 ? 'red' : 'green'} />}
        <StatCard label="Overdue books" value={overdue.data ? late : '—'} tone={late > 0 ? 'amber' : 'green'} />
        {isManager && <StatCard label="Hostel beds taken" value={hostelPct === null ? '—' : `${hostelPct}%`} tone="brand" />}
        {isManager && <StatCard label="Routes needing attention" value={routes.data ? attention : '—'} tone={attention > 0 ? 'amber' : 'green'} />}
      </div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} label="Facilities sections" />
      <div className="mt-5" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'inventory' && <InventoryTab onChanged={onChanged} />}
        {tab === 'assets' && <AssetsTab onChanged={onChanged} />}
        {tab === 'library' && <LibraryTab {...props} />}
        {tab === 'hostel' && <HostelTab {...props} />}
        {tab === 'transport' && <TransportTab {...props} />}
        {tab === 'canteen' && <CanteenTab {...props} />}
      </div>
    </div>
  )
}
