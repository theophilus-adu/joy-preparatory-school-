'use client'

import { Badge, Card, CardHeader, EmptyState, ErrorNote, Loading } from '@/components/ui'
import { useApi } from '@/lib/use-api'
import { formatDate } from '@/lib/utils'

interface Entry {
  date: string
  kind: 'positive' | 'negative'
  category: string | null
  severity: string | null
  description: string
  action_taken: string | null
}

export function BehaviourTab({ childId }: { childId: string }) {
  const { data, error, loading, reload } = useApi<Entry[]>(`/portal/children/${childId}/behaviour`)
  return (
    <Card>
      <CardHeader title="Conduct" />
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <div className="px-5 pb-5">
          <ErrorNote message={error} onRetry={reload} />
        </div>
      ) : !data?.length ? (
        <EmptyState title="No entries" />
      ) : (
        <ul className="divide-y divide-ink-100 border-t border-ink-100">
          {data.map((e, i) => (
            <li key={`${e.date}-${i}`} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-950">{e.category ?? (e.kind === 'positive' ? 'Commendation' : 'Incident')}</p>
                <div className="flex items-center gap-1.5">
                  {e.kind === 'negative' && e.severity && <Badge tone="amber">{e.severity}</Badge>}
                  <Badge tone={e.kind === 'positive' ? 'green' : 'red'}>{e.kind === 'positive' ? 'Positive' : 'Concern'}</Badge>
                </div>
              </div>
              <p className="mt-0.5 text-xs text-ink-500">{formatDate(e.date)}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-700">{e.description}</p>
              {e.action_taken && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-500">Action: {e.action_taken}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
