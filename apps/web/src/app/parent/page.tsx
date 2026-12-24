'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { MessagesPanel } from '@/components/communications/messages'
import { usePolling } from '@/components/communications/shared'
import { ParentHeader, ParentTabs, PasswordDialog } from '@/components/parent/chrome'
import { BehaviourTab } from '@/components/parent/behaviour'
import { FeedbackTab } from '@/components/parent/feedback'
import { HomeworkTab } from '@/components/parent/homework'
import { NoticesTab } from '@/components/parent/notices'
import { OverviewTab } from '@/components/parent/overview'
import { TAB_ORDER, type Overview, type TabKey } from '@/components/parent/types'
import { Card, ErrorNote, Spinner } from '@/components/ui'
import { apiClient, errorMessage } from '@/lib/api'
import { useStore } from '@/lib/store'
import { useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

export default function ParentPage() {
  const router = useRouter()
  const { ready, family, mustChangePassword, logout, changePassword } = useStore()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(0)
  const [tab, setTab] = useState<TabKey>('overview')
  const [changing, setChanging] = useState(false)
  const active = ready && family && !mustChangePassword
  const unread = useApi<{ unread: number }>(active ? '/messages/unread-count' : null)
  usePolling(() => void unread.reload(), 30000, Boolean(active))

  useEffect(() => {
    if (ready && (!family || mustChangePassword)) router.replace('/login')
  }, [ready, family, mustChangePassword, router])

  const load = useCallback(async () => {
    try {
      const response = await apiClient.get<Overview>('/api/family/overview')
      setOverview(response.data)
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    }
  }, [])

  useEffect(() => {
    if (active) void load()
  }, [active, load])

  useEffect(() => {
    const hash = window.location.hash.slice(1) as TabKey
    if (TAB_ORDER.includes(hash)) setTab(hash)
  }, [])

  const choose = (next: TabKey) => {
    setTab(next)
    history.replaceState(null, '', `#${next}`)
    window.scrollTo({ top: 0 })
  }

  const signOut = () => {
    logout()
    router.replace('/login')
  }

  if (!ready || !family || mustChangePassword || (!overview && !error)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <Spinner className="h-6 w-6 text-ink-500" />
      </div>
    )
  }

  const child = overview?.children[selected]

  return (
    <div className="min-h-screen bg-paper">
      <ParentHeader onPassword={() => setChanging(true)} onSignOut={signOut} />

      <main className="mx-auto max-w-4xl space-y-5 px-4 pb-28 pt-6 md:pb-10">
        {error && <ErrorNote message={error} onRetry={() => void load()} />}

        {overview && overview.children.length === 0 && tab !== 'notices' && tab !== 'feedback' && (
          <Card>
            <p className="px-5 py-8 text-center text-sm text-ink-500">No pupil is linked to this account.</p>
          </Card>
        )}

        {overview && overview.children.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pupil">
            {overview.children.map((c, i) => (
              <button
                key={c.id}
                aria-pressed={i === selected}
                onClick={() => setSelected(i)}
                className={cn(
                  'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
                  i === selected ? 'border-gold-400 bg-gold-400 text-white' : 'border-ink-200 bg-surface text-ink-700 hover:bg-ink-50',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {child && (
          <div>
            <h1 className="text-2xl font-semibold text-ink-950">{child.name}</h1>
            <p className="mt-1 text-sm text-ink-500">
              {child.className} · {child.studentId}
            </p>
          </div>
        )}

        <ParentTabs value={tab} onChange={choose} unread={unread.data?.unread ?? 0} />

        <div role="tabpanel" className="space-y-5">
          {tab === 'overview' && child && <OverviewTab key={child.id} child={child} />}
          {tab === 'notices' && <NoticesTab />}
          {tab === 'messages' && <MessagesPanel studentId={child ? Number(child.id) : undefined} onUnreadChange={() => void unread.reload()} />}
          {tab === 'homework' && child && <HomeworkTab key={child.id} childId={child.id} />}
          {tab === 'behaviour' && child && <BehaviourTab key={child.id} childId={child.id} />}
          {tab === 'feedback' && <FeedbackTab />}
        </div>
      </main>

      {changing && <PasswordDialog onClose={() => setChanging(false)} onChange={changePassword} />}
    </div>
  )
}
