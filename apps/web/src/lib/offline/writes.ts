export interface WriteRule {
  method: 'post' | 'put' | 'patch' | 'delete'
  pattern: RegExp
  label: (url: string) => string
}

const date = (url: string) => /(\d{4}-\d{2}-\d{2})/.exec(url)?.[1] ?? ''

export const OFFLINE_WRITES: WriteRule[] = [
  { method: 'put', pattern: /^\/api\/attendance\/\d{4}-\d{2}-\d{2}$/, label: (u) => `Class register for ${date(u)}` },
  { method: 'put', pattern: /^\/api\/scores$/, label: () => 'Marks' },
  { method: 'put', pattern: /^\/api\/promotion\/recommendations$/, label: () => 'Promotion recommendations' },
  { method: 'put', pattern: /^\/api\/remarks$/, label: () => 'Report card remark' },
  { method: 'put', pattern: /^\/api\/remarks\/headteacher$/, label: () => 'Headteacher’s remark' },
  { method: 'put', pattern: /^\/api\/report-approvals$/, label: () => 'Report card decision' },
  { method: 'post', pattern: /^\/api\/submissions$/, label: () => 'Marksheet submission' },
  { method: 'post', pattern: /^\/api\/submissions\/[^/]+\/review$/, label: () => 'Marksheet review' },
  { method: 'post', pattern: /^\/api\/discipline$/, label: () => 'Discipline note' },
  { method: 'post', pattern: /^\/hr\/leave$/, label: () => 'Leave request' },
  { method: 'post', pattern: /^\/hr\/leave\/\d+\/decide$/, label: () => 'Leave decision' },
  { method: 'post', pattern: /^\/hr\/leave\/\d+\/cancel$/, label: () => 'Leave cancellation' },
  { method: 'post', pattern: /^\/homework$/, label: () => 'New homework' },
  { method: 'put', pattern: /^\/homework\/\d+\/submissions\/\d+\/mark$/, label: () => 'Homework marking' },
]

export function queueGroup(method: string, url: string) {
  const path = url.split('?')[0]
  return path === '/api/scores' || path === '/api/submissions' ? 'marks' : `${method.toLowerCase()} ${path}`
}

export function queuedDetail(body: unknown) {
  if (Array.isArray(body)) return `${body.length} pupil${body.length === 1 ? '' : 's'}`
  const marks = (body as { marks?: unknown } | null | undefined)?.marks
  if (!marks || typeof marks !== 'object') return undefined
  const count = Object.keys(marks).length
  return `${count} pupil${count === 1 ? '' : 's'}`
}

export function ruleFor(method: string | undefined, url: string | undefined): WriteRule | null {
  if (!method || !url) return null
  const path = url.split('?')[0]
  const verb = method.toLowerCase()
  return OFFLINE_WRITES.find((rule) => rule.method === verb && rule.pattern.test(path)) ?? null
}
