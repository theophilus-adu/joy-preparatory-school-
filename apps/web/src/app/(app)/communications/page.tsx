'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { AnnouncementList } from '@/components/communications/announcements'
import { BulkComposer, OutboxPanel, ReminderCard } from '@/components/communications/bulk'
import { ComplaintForm, ComplaintInbox, MyComplaints } from '@/components/communications/complaints'
import { EventList } from '@/components/communications/events'
import { MessagesPanel } from '@/components/communications/messages'
import { usePolling } from '@/components/communications/shared'
import { PageHeader, Tabs, Toast } from '@/components/ui'
import { useStore } from '@/lib/store'
import { useApi } from '@/lib/use-api'

type TabKey = 'announcements' | 'events' | 'messages' | 'send' | 'complaints'

export default function CommunicationsPage() {
  const { user } = useStore()
  const params = useSearchParams()
  const initial = params.get('tab')
  const [tab, setTab] = useState<TabKey>(
    initial === 'events' || initial === 'messages' || initial === 'send' || initial === 'complaints' ? initial : 'announcements',
  )
  const [toast, setToast] = useState<string | null>(null)
  const [feedbackKey, setFeedbackKey] = useState(0)
  const unread = useApi<{ unread: number }>('/messages/unread-count')
  usePolling(() => void unread.reload(), 30000)

  if (!user) return null
  const management = user.role === 'proprietor' || user.role === 'headteacher'
  const canRemind = user.role === 'proprietor' || user.role === 'accountant'
  const count = unread.data?.unread ?? 0

  return (
    <div>
      <PageHeader title="Communications" />
      <Tabs
        label="Communications"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'announcements', label: 'Announcements' },
          { key: 'events', label: 'Events' },
          { key: 'messages', label: count > 0 ? `Messages (${count})` : 'Messages' },
          { key: 'send', label: 'Send' },
          { key: 'complaints', label: 'Complaints' },
        ]}
      />
      <div className="mt-5 space-y-5" role="tabpanel">
        {tab === 'announcements' && <AnnouncementList staff canPublish={management} onNotice={setToast} />}
        {tab === 'events' && <EventList canPublish={management} onNotice={setToast} />}
        {tab === 'messages' && <MessagesPanel onUnreadChange={() => void unread.reload()} />}
        {tab === 'send' && (
          <>
            <BulkComposer role={user.role} onNotice={setToast} />
            {canRemind && <ReminderCard onNotice={setToast} />}
            {management && <OutboxPanel onNotice={setToast} />}
          </>
        )}
        {tab === 'complaints' &&
          (management ? (
            <ComplaintInbox onNotice={setToast} />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              <ComplaintForm
                onSent={() => {
                  setFeedbackKey((k) => k + 1)
                  setToast('Feedback sent')
                }}
              />
              <MyComplaints refreshKey={feedbackKey} />
            </div>
          ))}
      </div>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
