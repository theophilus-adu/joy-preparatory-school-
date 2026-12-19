'use client'

import { useState } from 'react'
import { PageHeader, Tabs } from '@/components/ui'
import { AttendanceTab } from '@/components/reports/attendance-tab'
import { BeceTab } from '@/components/reports/bece-tab'
import { EnrolmentTab } from '@/components/reports/enrolment-tab'
import { ExportsTab } from '@/components/reports/exports-tab'
import { FinanceTab } from '@/components/reports/finance-tab'
import { PerformanceTab } from '@/components/reports/performance-tab'
import { StaffingTab } from '@/components/reports/staffing-tab'
import { useStore } from '@/lib/store'

type Tab = 'enrolment' | 'staffing' | 'attendance' | 'performance' | 'bece' | 'finance' | 'exports'

const TABS: { key: Tab; label: string; roles: string[] }[] = [
  { key: 'finance', label: 'Finance', roles: ['proprietor', 'headteacher', 'accountant'] },
  { key: 'enrolment', label: 'Enrolment', roles: ['proprietor', 'headteacher', 'accountant'] },
  { key: 'attendance', label: 'Attendance', roles: ['proprietor', 'headteacher', 'accountant'] },
  { key: 'performance', label: 'Performance', roles: ['proprietor', 'headteacher'] },
  { key: 'bece', label: 'BECE mock', roles: ['proprietor', 'headteacher'] },
  { key: 'staffing', label: 'Staffing', roles: ['proprietor', 'headteacher', 'accountant'] },
  { key: 'exports', label: 'Exports', roles: ['proprietor', 'headteacher', 'accountant'] },
]

export default function ReportsPage() {
  const { user, data } = useStore()
  const role = user?.role ?? ''
  const tabs = TABS.filter((t) => t.roles.includes(role))
  const [chosen, setChosen] = useState<Tab | null>(null)
  const tab = tabs.find((t) => t.key === chosen)?.key ?? tabs[0]?.key

  return (
    <>
      <PageHeader title="Reports" />
      <div className="no-print mb-5">
        <Tabs value={tab as Tab} onChange={setChosen} tabs={tabs.map(({ key, label }) => ({ key, label }))} label="Report type" />
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'finance' && <FinanceTab />}
        {tab === 'enrolment' && <EnrolmentTab schoolName={data.school.name} />}
        {tab === 'attendance' && <AttendanceTab />}
        {tab === 'performance' && <PerformanceTab />}
        {tab === 'bece' && <BeceTab />}
        {tab === 'staffing' && <StaffingTab />}
        {tab === 'exports' && <ExportsTab role={role} />}
      </div>
    </>
  )
}
