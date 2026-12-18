'use client'

import { Card, CardHeader, EmptyState, ErrorNote, Loading } from '@/components/ui'
import { AnnouncementItem } from '@/components/communications/announcements'
import { EventRows } from '@/components/communications/events'
import type { Announcement, EventItem } from '@/components/communications/shared'
import { useApi } from '@/lib/use-api'

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function NoticesTab() {
  const notices = useApi<Announcement[]>('/announcements')
  const events = useApi<EventItem[]>('/events', { start: todayIso() })

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Announcements" />
        {notices.loading && !notices.data ? (
          <Loading />
        ) : notices.error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={notices.error} onRetry={notices.reload} />
          </div>
        ) : !notices.data?.length ? (
          <EmptyState title="No announcements" />
        ) : (
          <ul className="divide-y divide-ink-100 border-t border-ink-100">
            {notices.data.map((n) => (
              <AnnouncementItem key={n.id} item={n} />
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title="Upcoming events" />
        {events.loading && !events.data ? (
          <Loading />
        ) : events.error ? (
          <div className="px-5 pb-5">
            <ErrorNote message={events.error} onRetry={events.reload} />
          </div>
        ) : !events.data?.length ? (
          <EmptyState title="No upcoming events" />
        ) : (
          <EventRows items={events.data} />
        )}
      </Card>
    </div>
  )
}
