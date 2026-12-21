const HIDDEN = '[data-joy-ui], [data-joy-private], input[type="password"]'
const MAX_JPEG_BYTES = 46 * 1024
const QUALITIES = [0.72, 0.56, 0.42, 0.3]

function clean(value: string | null | undefined, max = 120) {
  const flat = (value ?? '').replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

function hiddenFromJoy(el: Element) {
  return !!el.closest(HIDDEN)
}

function visible(el: Element) {
  if (hiddenFromJoy(el)) return false
  const node = el as HTMLElement
  if (!node.getClientRects().length) return false
  const style = getComputedStyle(node)
  return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0
}

function nameOf(el: Element): string {
  const node = el as HTMLElement
  const aria = node.getAttribute('aria-label')
  if (aria) return clean(aria)
  const labelledBy = node.getAttribute('aria-labelledby')
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
    if (text.trim()) return clean(text)
  }
  if (node instanceof HTMLInputElement || node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement) {
    const label = node.labels?.[0]?.textContent
    if (label) return clean(label)
    const wrapping = node.closest('label')?.textContent
    if (wrapping) return clean(wrapping)
    if ('placeholder' in node && node.placeholder) return clean(node.placeholder)
    return clean(node.name)
  }
  return clean(node.innerText || node.textContent || node.getAttribute('title'))
}

function rowContext(el: Element) {
  const row = el.closest('tr, li, [role="row"], [data-row]')
  if (!row) return ''
  const first = row.querySelector('th, td, [data-name], p, span')
  return clean(first?.textContent ?? row.textContent, 50)
}

function valueOf(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
  if (el instanceof HTMLSelectElement) return clean(el.selectedOptions[0]?.textContent ?? el.value, 80)
  if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) return el.checked ? 'checked' : 'not checked'
  return clean(el.value, 160)
}

function rootOfScreen(): Element {
  const dialogs = Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]')).filter(visible)
  return dialogs[dialogs.length - 1] ?? document.querySelector('main') ?? document.body
}

export interface ScreenReading {
  page: string
  title: string
  dialogOpen: boolean
  headings: string[]
  fields: { label: string; value: string; row?: string }[]
  actions: string[]
  tables: { headers: string[]; rows: string[][]; totalRows: number }[]
  text: string
}

export function readScreen(): ScreenReading {
  const root = rootOfScreen()
  const dialogOpen = root.matches('[role="dialog"], [role="alertdialog"], dialog')
  const headings = Array.from(root.querySelectorAll('h1, h2, h3'))
    .filter(visible)
    .map((h) => clean(h.textContent))
    .filter(Boolean)
    .slice(0, 15)

  const fields: ScreenReading['fields'] = []
  for (const el of Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'))) {
    if (fields.length >= 60 || !visible(el)) continue
    if (el instanceof HTMLInputElement && ['hidden', 'password', 'file', 'submit', 'button'].includes(el.type)) continue
    if (el instanceof HTMLInputElement && el.type === 'radio' && !el.checked) continue
    const row = rowContext(el)
    fields.push({ label: nameOf(el), value: valueOf(el), ...(row ? { row } : {}) })
  }

  const actions: string[] = []
  for (const el of Array.from(root.querySelectorAll('button, a[href], [role="tab"], [role="button"], summary'))) {
    if (actions.length >= 50 || !visible(el)) continue
    if ((el as HTMLButtonElement).disabled) continue
    const name = nameOf(el)
    if (name && !actions.includes(name)) actions.push(name)
  }

  const tables = Array.from(root.querySelectorAll('table'))
    .filter(visible)
    .slice(0, 3)
    .map((table) => {
      const headers = Array.from(table.querySelectorAll('thead th')).map((th) => clean(th.textContent, 40))
      const bodyRows = Array.from(table.querySelectorAll('tbody tr'))
      const rows = bodyRows.slice(0, 20).map((tr) => Array.from(tr.querySelectorAll('td, th')).map((td) => clean(td.textContent, 40)))
      return { headers, rows, totalRows: bodyRows.length }
    })

  let raw = (root as HTMLElement).innerText ?? ''
  for (const secret of Array.from(root.querySelectorAll<HTMLElement>('[data-joy-private], [data-joy-ui]'))) {
    const words = secret.innerText?.trim()
    if (words) raw = raw.split(words).join('[hidden]')
  }
  const text = clean(raw, 3500)
  return {
    page: location.pathname,
    title: clean(document.title),
    dialogOpen,
    headings,
    fields,
    actions,
    tables,
    text,
  }
}

function normal(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function findOnScreen(label: string): HTMLElement | null {
  const wanted = normal(label)
  if (!wanted) return null
  const selector = 'button, a[href], [role="tab"], [role="button"], [role="menuitem"], summary, input, select, textarea, label, h1, h2, h3'
  let best: { el: HTMLElement; score: number } | null = null
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    if (!visible(el)) continue
    const name = normal(nameOf(el))
    if (!name) continue
    let score = 0
    if (name === wanted) score = 100
    else if (name.startsWith(wanted)) score = 80
    else if (name.includes(wanted)) score = 60
    else if (wanted.includes(name) && name.length > 3) score = 40
    if (score === 0) continue
    if (el.matches('button, a[href], [role="tab"], [role="button"], input, select, textarea')) score += 5
    if (!best || score > best.score) best = { el, score }
  }
  return best?.el ?? null
}

let spotlight: { node: HTMLDivElement; timer: number; frame: number } | null = null

export function clearSpotlight() {
  if (!spotlight) return
  window.clearTimeout(spotlight.timer)
  cancelAnimationFrame(spotlight.frame)
  spotlight.node.remove()
  spotlight = null
}

export function pointTo(label: string) {
  const target = findOnScreen(label)
  if (!target) return null
  clearSpotlight()
  target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
  const node = document.createElement('div')
  node.setAttribute('data-joy-ui', '')
  node.setAttribute('aria-hidden', 'true')
  node.className = 'joy-spotlight'
  document.body.appendChild(node)
  const place = () => {
    const rect = target.getBoundingClientRect()
    node.style.transform = `translate(${rect.left - 6}px, ${rect.top - 6}px)`
    node.style.width = `${rect.width + 12}px`
    node.style.height = `${rect.height + 12}px`
    if (spotlight) spotlight.frame = requestAnimationFrame(place)
  }
  spotlight = { node, timer: window.setTimeout(clearSpotlight, 6000), frame: 0 }
  place()
  return nameOf(target) || label
}

function bytesOf(base64: string) {
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor((base64.length * 3) / 4) - padding
}

function encode(canvas: HTMLCanvasElement): string | null {
  let source = canvas
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const quality of QUALITIES) {
      const url = source.toDataURL('image/jpeg', quality)
      const data = url.slice(url.indexOf(',') + 1)
      if (bytesOf(data) <= MAX_JPEG_BYTES) return data
    }
    const smaller = document.createElement('canvas')
    smaller.width = Math.max(160, Math.round(source.width * 0.72))
    smaller.height = Math.max(90, Math.round(source.height * 0.72))
    smaller.getContext('2d')?.drawImage(source, 0, 0, smaller.width, smaller.height)
    source = smaller
  }
  return null
}

export async function captureScreen(): Promise<string | null> {
  const { snapdom } = await import('@zumer/snapdom')
  const longest = Math.max(window.innerWidth, window.innerHeight)
  const scale = Math.min(1, 1024 / longest)
  const background = getComputedStyle(document.body).backgroundColor || '#ffffff'
  const canvas = await snapdom.toCanvas(document.body, {
    clip: 'viewport',
    scale,
    exclude: [HIDDEN],
    excludeMode: 'hide',
    embedFonts: false,
    fast: 'auto',
    placeholders: false,
    backgroundColor: background,
  })
  return encode(canvas)
}

function signature() {
  const root = rootOfScreen() as HTMLElement
  const body = root.innerText ?? ''
  let hash = 0
  for (let i = 0; i < Math.min(body.length, 4000); i++) hash = (hash * 31 + body.charCodeAt(i)) | 0
  const fields = Array.from(root.querySelectorAll<HTMLInputElement>('input:checked, input[type="text"], input[type="number"], select'))
    .slice(0, 200)
    .map((el) => el.value)
    .join('|')
  for (let i = 0; i < fields.length; i++) hash = (hash * 31 + fields.charCodeAt(i)) | 0
  return `${location.pathname}|${Math.round(window.scrollY / 80)}|${window.innerWidth}x${window.innerHeight}|${hash}`
}

export class ScreenWatcher {
  private timer: number | null = null
  private last = ''
  private busy = false

  constructor(private readonly send: (jpegBase64: string) => Promise<void>) {}

  start() {
    if (this.timer !== null) return
    this.last = ''
    this.timer = window.setInterval(() => void this.tick(), 1500)
    void this.tick()
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
  }

  async now() {
    this.last = ''
    await this.tick()
  }

  private async tick() {
    if (this.busy || document.hidden) return
    const current = signature()
    if (current === this.last) return
    this.busy = true
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 350))
      const settled = signature()
      const frame = await captureScreen()
      if (frame) {
        await this.send(frame)
        this.last = settled
      }
    } catch {
      this.last = current
    } finally {
      this.busy = false
    }
  }
}
