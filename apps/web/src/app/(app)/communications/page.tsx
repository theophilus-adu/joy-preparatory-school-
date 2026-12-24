'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { AnnouncementList } from '@/components/communications/announcements'
import { BulkComposer, OutboxPanel, ReminderCard } from '@/components/communications/bulk'
import { ComplaintForm, ComplaintInbox, MyComplaints } from '@/components/communications/complaints'
import { EventList } from '@/components/communications/events'
import { MessagesPanel } from '@/components/communications/messages'
import { PageHeader, Tabs, Toast } from '@/components/ui'
import { useInbox } from '@/lib/inbox'
import { useStore } from '@/lib/store'

type TabKey = 'announcements' | 'events' | 'messages' | 'send' | 'complaints'

const pickTab = (value: string | null): TabKey =>
  value === 'events' || value === 'messages' || value === 'send' || value === 'complaints' ? value : 'announcements'

const withCount = (label: string, count: number) => (count > 0 ? `${label} (${count > 99 ? '99+' : count})` : label)

export default function CommunicationsPage() {
  const { user } = useStore()
  const params = useSearchParams()
  const asked = params.get('tab')
  const [tab, setTab] = useState<TabKey>(pickTab(asked))
  const [toast, setToast] = useState<string | null>(null)
  const [feedbackKey, setFeedbackKey] = useState(0)
  const [sentKey, setSentKey] = useState(0)
  const afterSending = (text: string) => {
    setToast(text)
    setSentKey((k) => k + 1)
  }
  const { counts, reload, markSeen } = useInbox()

  useEffect(() => {
    if (asked) setTab(pickTab(asked))
  }, [asked])

  const waiting = tab === 'announcements' || tab === 'events' || tab === 'complaints' ? counts[tab] : 0
  useEffect(() => {
    if ((tab === 'announcements' || tab === 'events' || tab === 'complaints') && waiting > 0) void markSeen(tab)
  }, [tab, waiting, markSeen])

  if (!user) return null
  const management = user.role === 'proprietor' || user.role === 'headteacher'
  const canRemind = user.role === 'proprietor' || user.role === 'accountant'

  return (
    <div>
      <PageHeader title="Communications" />
      <Tabs
        label="Communications"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'announcements', label: withCount('Announcements', counts.announcements) },
          { key: 'events', label: withCount('Events', counts.events) },
          { key: 'messages', label: withCount('Messages', counts.messages) },
          { key: 'send', label: 'Send' },
          { key: 'complaints', label: withCount('Complaints', counts.complaints) },
        ]}
      />
      <div className="mt-5 space-y-5" role="tabpanel">
        {tab === 'announcements' && <AnnouncementList staff canPublish={management} onNotice={setToast} />}
        {tab === 'events' && <EventList canPublish={management} onNotice={setToast} />}
        {tab === 'messages' && <MessagesPanel onUnreadChange={() => void reload()} />}
        {tab === 'send' && (
          <>
            <BulkComposer role={user.role} onNotice={afterSending} />
            {canRemind && <ReminderCard onNotice={afterSending} />}
            {management && <OutboxPanel key={sentKey} onNotice={setToast} />}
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
