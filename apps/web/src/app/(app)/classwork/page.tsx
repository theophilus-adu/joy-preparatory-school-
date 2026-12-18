'use client'

import { useState } from 'react'
import { ExamsTab } from '@/components/classwork/exams'
import { HomeworkTab } from '@/components/classwork/homework'
import { NotesTab } from '@/components/classwork/notes'
import { useSetup } from '@/components/classroom/use-setup'
import { Card, ErrorNote, Loading, PageHeader, Tabs, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'

type Tab = 'homework' | 'notes' | 'exams'

export default function ClassworkPage() {
  const { user } = useStore()
  const setup = useSetup()
  const manage = user?.role === 'proprietor' || user?.role === 'headteacher'
  const [tab, setTab] = useState<Tab>('homework')
  const [toast, setToast] = useState<string | null>(null)

  if (setup.loading && !setup.sections.length) return <Loading rows={5} />
  if (setup.error) return <ErrorNote message={setup.error} onRetry={setup.reload} />

  return (
    <>
      <PageHeader title="Classwork" />
      <Card>
        <div className="px-3 pt-1 sm:px-5">
          <Tabs
            value={tab}
            onChange={setTab}
            label="Classwork"
            tabs={[
              { key: 'homework', label: 'Homework' },
              { key: 'notes', label: 'Lesson notes' },
              { key: 'exams', label: 'Exams' },
            ]}
          />
        </div>
        {tab === 'homework' && <HomeworkTab setup={setup} toast={setToast} />}
        {tab === 'notes' && <NotesTab setup={setup} manage={manage} toast={setToast} />}
        {tab === 'exams' && <ExamsTab setup={setup} manage={manage} toast={setToast} />}
      </Card>
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
