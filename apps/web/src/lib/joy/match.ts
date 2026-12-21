const WORDS: Record<string, string> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  first: '1',
  second: '2',
  third: '3',
  i: '1',
  ii: '2',
  iii: '3',
}

export function tokens(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => WORDS[word] ?? word)
}

function distance(a: string, b: string) {
  if (a === b) return 0
  const row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const held = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
      previous = held
    }
  }
  return row[b.length]
}

export function similarity(a: string, b: string) {
  if (!a || !b) return 0
  if (a === b) return 1
  return 1 - distance(a, b) / Math.max(a.length, b.length)
}

function sounds(word: string) {
  return word
    .replace(/ph/g, 'f')
    .replace(/(.)\1+/g, '$1')
    .replace(/[aeiouy]+/g, 'a')
}

function wordScore(want: string, have: string) {
  if (want === have) return 1
  if (have.startsWith(want) && want.length >= 3) return 0.9
  return Math.max(similarity(want, have), similarity(sounds(want), sounds(have)) * 0.92)
}

export function nameScore(query: string, name: string) {
  const want = tokens(query)
  const have = tokens(name)
  if (!want.length || !have.length) return 0
  let total = 0
  for (const word of want) total += Math.max(...have.map((h) => wordScore(word, h)))
  return total / want.length
}

export interface Ranked<T> {
  item: T
  score: number
}

export function rank<T>(query: string, items: T[], label: (item: T) => string[], floor = 0.72): Ranked<T>[] {
  return items
    .map((item) => ({ item, score: Math.max(...label(item).map((l) => nameScore(query, l))) }))
    .filter((r) => r.score >= floor)
    .sort((a, b) => b.score - a.score)
}

export type Choice<T> = { ok: true; item: T } | { ok: false; reason: 'none' | 'unsure'; options: T[] }

export function pickOne<T>(query: string, items: T[], label: (item: T) => string[], exact?: (item: T) => boolean): Choice<T> {
  if (exact) {
    const hit = items.find(exact)
    if (hit) return { ok: true, item: hit }
  }
  const ranked = rank(query, items, label)
  if (!ranked.length) return { ok: false, reason: 'none', options: [] }
  const [top, next] = ranked
  if (!next || top.score - next.score >= 0.08 || top.score === 1) return { ok: true, item: top.item }
  return { ok: false, reason: 'unsure', options: ranked.slice(0, 4).map((r) => r.item) }
}

export function sameClassName(query: string, name: string) {
  const want = tokens(query)
  const have = tokens(name)
  const digits = (list: string[]) => list.filter((w) => /^\d+$/.test(w)).join(' ')
  if (digits(want) !== digits(have)) return 0
  const a = want.filter((w) => !/^\d+$/.test(w)).join('')
  const b = have.filter((w) => !/^\d+$/.test(w)).join('')
  const alias = (w: string) =>
    w
      .replace(/^(p|pri|prim)$/, 'primary')
      .replace(/^(kg|kinder)$/, 'kindergarten')
      .replace(/^(jhs|jss|juniorhigh|juniorhighschool|jhschool)$/, 'jhs')
      .replace(/^(bs|b)$/, 'basic')
  return similarity(alias(a), alias(b))
}
