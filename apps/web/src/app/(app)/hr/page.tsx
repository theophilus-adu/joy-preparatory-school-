'use client'

import { useState } from 'react'
import { PageHeader, Tabs } from '@/components/ui'
import { StaffAttendanceTab } from '@/components/hr/attendance-tab'
import { AppraisalsTab, MyAppraisalTab } from '@/components/hr/appraisals-tab'
import { LeaveTab } from '@/components/hr/leave-tab'
import { MyDayTab } from '@/components/hr/my-day-tab'
import { PayrollTab } from '@/components/hr/payroll-tab'
import { PayslipsTab } from '@/components/hr/payslips-tab'
import { useStore } from '@/lib/store'

type Tab = 'day' | 'leave' | 'attendance' | 'appraisals' | 'mine' | 'payroll' | 'payslips'

const PERSONAL: Tab[] = ['day', 'payslips', 'mine']

const TABS: { key: Tab; label: string; roles: string[] }[] = [
  { key: 'day', label: 'My day', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
  { key: 'leave', label: 'Leave', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
  { key: 'attendance', label: 'Staff attendance', roles: ['proprietor', 'headteacher', 'accountant'] },
  { key: 'appraisals', label: 'Appraisals', roles: ['proprietor', 'headteacher'] },
  { key: 'mine', label: 'My appraisal', roles: ['headteacher', 'teacher', 'accountant'] },
  { key: 'payroll', label: 'Payroll', roles: ['proprietor', 'accountant'] },
  { key: 'payslips', label: 'My payslips', roles: ['proprietor', 'headteacher', 'teacher', 'accountant'] },
]

export default function HrPage() {
  const { user } = useStore()
  const role = user?.role ?? ''
  const tabs = TABS.filter((t) => t.roles.includes(role) && (user?.staffId || !PERSONAL.includes(t.key)))
  const [chosen, setChosen] = useState<Tab | null>(null)
  const tab = tabs.find((t) => t.key === chosen)?.key ?? tabs[0]?.key
  const management = role === 'proprietor' || role === 'headteacher'

  return (
    <>
      <PageHeader title="Leave & payroll" />
      <div className="mb-5">
        <Tabs value={tab as Tab} onChange={setChosen} tabs={tabs.map(({ key, label }) => ({ key, label }))} label="Staff records" />
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'day' && <MyDayTab />}
        {tab === 'leave' && <LeaveTab canDecide={management} canSeeAll={management || role === 'accountant'} />}
        {tab === 'attendance' && <StaffAttendanceTab />}
        {tab === 'appraisals' && <AppraisalsTab />}
        {tab === 'mine' && <MyAppraisalTab />}
        {tab === 'payroll' && <PayrollTab />}
        {tab === 'payslips' && <PayslipsTab />}
      </div>
    </>
  )
}
