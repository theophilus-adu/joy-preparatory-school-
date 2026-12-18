export interface Entry {
  id: number
  term_id: number
  section_id: number
  subject_id: number
  teacher_id: number | null
  day_of_week: number
  start_time: string
  end_time: string
  room: string | null
}

export const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function hhmm(value: string) {
  return value.slice(0, 5)
}

export function slotKey(e: Pick<Entry, 'start_time' | 'end_time'>) {
  return `${hhmm(e.start_time)}-${hhmm(e.end_time)}`
}

export function visibleDays(entries: Entry[]) {
  const days = new Set([1, 2, 3, 4, 5])
  for (const e of entries) days.add(e.day_of_week)
  return [...days].sort((a, b) => a - b)
}

export function slotsOf(entries: Entry[]) {
  const map = new Map<string, { start: string; end: string }>()
  for (const e of entries) map.set(slotKey(e), { start: hhmm(e.start_time), end: hhmm(e.end_time) })
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v }))
}
