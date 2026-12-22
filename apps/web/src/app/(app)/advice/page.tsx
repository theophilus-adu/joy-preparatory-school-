'use client'

import { CheckCircle2, MessageSquare, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useCallback, useState } from 'react'
import { BankDialog, BriefDialog, SendAllDialog, SendDialog } from '@/components/advice/dialogs'
import { Group, type RowActions } from '@/components/advice/group'
import { Gaps, Numbers, Results, Waiting } from '@/components/advice/panels'
import type { AdviceData, AdviceGroup, AdviceItem } from '@/components/advice/types'
import { Button, Card, EmptyState, ErrorNote, Loading, PageHeader, Segmented, Toast } from '@/components/ui'
import apiClient, { errorMessage } from '@/lib/api'
import { useStore } from '@/lib/store'
import { call, useApi } from '@/lib/use-api'
import { cn } from '@/lib/utils'

type Area = 'all' | 'money' | 'families' | 'learning' | 'staff'

const AREA: Record<string, Exclude<Area, 'all'>> = {
  money: 'money',
  attendance: 'families',
  retention: 'families',
  parents: 'families',
  growth: 'families',
  learning: 'learning',
  people: 'staff',
  compliance: 'staff',
}
const AREA_LABEL: [Area, string][] = [['all', 'All'], ['money', 'Money'], ['families', 'Families'], ['learning', 'Learning'], ['staff', 'Staff']]

export default function AdvicePage() {
  const { user } = useStore()
  const show = useSearchParams().get('show')
  const { data, error, loading, reload, setData } = useApi<AdviceData>('/api/advice')
  const [area, setArea] = useState<Area>('all')
  const [sending, setSending] = useState<AdviceItem | null>(null)
  const [sendingAll, setSendingAll] = useState<AdviceGroup | null>(null)
  const [bank, setBank] = useState(false)
  const [brief, setBrief] = useState<{ text: string; phone: string | null } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const [checking, setChecking] = useState(false)

  const change = useCallback(
    async (path: string, body: unknown, message: string) => {
      const result = await call('post', path, body)
      setProblem(result.ok ? '' : result.message)
      if (result.ok) setToast(message)
      await reload()
    },
    [reload],
  )

  async function recheck() {
    setChecking(true)
    const result = await call<AdviceData>('post', '/api/advice/refresh')
    setChecking(false)
    setProblem(result.ok ? '' : result.message)
    if (result.ok) setData(result.data)
  }

  async function openBrief() {
    try {
      const response = await apiClient.get<{ text: string; phone: string | null }>('/api/advice/brief')
      setBrief(response.data)
    } catch (e) {
      setProblem(errorMessage(e))
    }
  }

  function sent(message: string) {
    setSending(null)
    setSendingAll(null)
    setBrief(null)
    setToast(message)
    void reload()
  }

  const actions: RowActions = {
    onAct: (item) => (item.action.type === 'bank' ? setBank(true) : setSending(item)),
    onDone: (item) => void change(`/api/advice/${item.id}/done`, {}, 'Marked as done'),
    onDismiss: (item, reason) => void change(`/api/advice/${item.id}/dismiss`, { reason }, 'Hidden'),
  }

  const groups = data?.groups ?? []
  const present = new Set<Area>(groups.map((g) => AREA[g.area]))
  const options = AREA_LABEL.filter(([key]) => key === 'all' || present.has(key))
  const active = options.some(([key]) => key === area) ? area : 'all'
  const listed = groups.filter((g) => active === 'all' || AREA[g.area] === active)
  const opened = listed.some((g) => g.kind === show) ? show : listed[0]?.kind
  const side = data && (data.waiting.length > 0 || data.results.rows.length > 0 || data.summary.gaps.length > 0)

  return (
    <>
      <PageHeader
        title="What to do"
        actions={
          <>
            {user && user.role !== 'teacher' && (
              <Button variant="secondary" onClick={openBrief} disabled={!data}><MessageSquare className="h-4 w-4" /> Summary</Button>
            )}
            <Button variant="secondary" onClick={recheck} disabled={checking} aria-label="Check again"><RefreshCw className={cn('h-4 w-4', checking && 'animate-spin')} /></Button>
          </>
        }
      />
      {(error || problem) && <div className="mb-4"><ErrorNote message={problem || error} onRetry={reload} /></div>}
      {loading && !data && <Card><Loading rows={6} /></Card>}
      {data && (
        <>
          <Numbers data={data} onBank={() => setBank(true)} />
          {options.length > 2 && <div className="mb-4"><Segmented value={active} onChange={setArea} options={options} /></div>}
          <div className="flex flex-wrap items-start gap-5">
            <div className="min-w-0 flex-[999_1_460px] space-y-4">
              {listed.length === 0 && (
                <Card><EmptyState icon={<CheckCircle2 className="h-6 w-6" />} title="Nothing needs you right now" /></Card>
              )}
              {listed.map((g) => (
                <Group key={g.kind} group={g} startOpen={g.kind === opened} jump={g.kind === show} onTextAll={() => setSendingAll(g)} actions={actions} />
              ))}
            </div>
            {side && (
              <div className="min-w-0 flex-[1_1_300px] space-y-4">
                <Results data={data} />
                <Waiting items={data.waiting} onUndo={(item) => void change(`/api/advice/${item.id}/undo`, {}, 'Put back')} />
                <Gaps data={data} />
              </div>
            )}
          </div>
          <BankDialog open={bank} current={data.summary.cash?.bank ?? null} onClose={() => setBank(false)} onSaved={(next) => { setData(next); setBank(false); setToast('Saved') }} />
        </>
      )}
      <SendDialog item={sending} onClose={() => setSending(null)} onSent={sent} onStale={() => void reload()} />
      <SendAllDialog group={sendingAll} onClose={() => setSendingAll(null)} onSent={sent} />
      <BriefDialog brief={brief} onClose={() => setBrief(null)} onSent={sent} />
      <Toast message={toast} onDone={() => setToast(null)} />
    </>
  )
}
