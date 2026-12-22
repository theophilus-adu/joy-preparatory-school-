export interface AdviceAction {
  type: 'sms' | 'message' | 'open' | 'bank'
  label: string
  text?: string
  href?: string
}

export interface AdviceItem {
  id: string
  kind: string
  urgency: number
  title: string
  why: string[]
  step: string
  action: AdviceAction
  studentId: string | null
  value: number | null
  status: string
  since: string
  last: { did: string; on: string; next: string | null } | null
}

export interface AdviceGroup {
  kind: string
  label: string
  area: string
  urgency: number
  value: number | null
  items: AdviceItem[]
}

export interface AdviceData {
  ranAt: string
  groups: AdviceGroup[]
  waiting: AdviceItem[]
  summary: {
    term: string | null
    pupils?: number
    fees?: { billed: number; collected: number; rate: number; until: string; expected: number | null; basis: string | null } | null
    cash?: { until: string; in: number; salaries: number; running: number; bank: number | null; bankOn: string | null; gap: number | null } | null
    attendance?: { rate: number | null; before: number | null; days: number } | null
    average?: number | null
    gaps: { area: string; missing: string; gain: string; href: string }[]
  }
  results: { money: number; rows: { kind: string; label: string; did: string; checked: number; worked: number; money: number }[] }
}

export const cedis = (n: number) => `GHS ${Math.round(n).toLocaleString('en-GH')}`

export const shortDay = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
