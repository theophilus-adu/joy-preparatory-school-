'use client'

import {
  AlertTriangle,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  MousePointerClick,
  RotateCcw,
  SendHorizonal,
  WifiOff,
  X,
} from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import apiClient, { errorMessage } from '@/lib/api'
import { JoyLive, type JoyPhase, type JoyTicket, type JoyWireEvent } from '@/lib/joy/live'
import { clearSpotlight, ScreenWatcher } from '@/lib/joy/screen'
import { commitProposal, runTool, type NewProposal, type Proposal } from '@/lib/joy/tools'
import { useStore } from '@/lib/store'
import type { Role } from '@/lib/types'
import { cn } from '@/lib/utils'
import { NAV } from '../app-shell'
import { Logo } from '../logo'
import { ProposalCard } from './proposal-card'

type Phase = 'starting' | 'ready' | 'reconnecting' | 'resting' | 'offline' | 'server' | 'error'

type Item =
  | { kind: 'msg'; id: string; who: 'user' | 'joy'; text: string; interim: string; done: boolean }
  | { kind: 'step'; id: string; text: string }
  | { kind: 'card'; id: string; proposal: Proposal }

const IDLE_MS = 5 * 60_000

function pageName(path: string) {
  const exact = NAV.find((n) => n.href === path)
  if (exact) return exact.label
  const parent = NAV.find((n) => n.href !== '/' && path.startsWith(`${n.href}/`))
  if (parent) return parent.label
  return path.replace(/^\//, '').replace(/[-/]/g, ' ') || 'home'
}

const STEP_LABEL: Record<string, (args: Record<string, unknown>) => string> = {
  open_page: (a) => `Opened ${pageName(String(a.page ?? ''))}`,
  open_student: (a) => `Opened ${String(a.student ?? 'a pupil')}`,
  read_screen: () => 'Read your screen',
  point_to: (a) => `Pointed to “${String(a.label ?? '')}”`,
  find_students: (a) => `Searched for ${String(a.query ?? 'pupils')}`,
  student_summary: (a) => `Looked up ${String(a.student ?? 'a pupil')}`,
  class_summary: (a) => `Looked at ${String(a.class_name ?? 'a class')}`,
  what_to_do: () => 'Checked what needs doing',
  school_overview: () => 'Checked today’s overview',
  click_button: (a) => `Tapped “${String(a.label ?? '')}”`,
  fill_field: (a) => `Filled in ${String(a.label ?? 'a field')}`,
}

const NAVIGATES = new Set(['open_page', 'open_student', 'point_to', 'click_button', 'fill_field'])
const NEEDS_SIGHT = new Set(['read_screen', 'click_button', 'fill_field'])

const IDEAS: Record<Role, string[]> = {
  teacher: ['Mark today’s register', 'Who is absent today?', 'Enter marks for my class', 'How do I submit my marksheet?'],
  headteacher: ['What should I do today?', 'Which classes have not marked the register?', 'What is waiting for my approval?', 'Write a remark for a pupil'],
  proprietor: ['What should I do today?', 'How much fees came in today?', 'Who owes the most fees?', 'Draft a notice to parents'],
  accountant: ['What should I do today?', 'How much fees came in today?', 'Who owes the most fees?', 'How do I record a payment?'],
}

function join(existing: string, incoming: string) {
  if (!existing) return incoming.trimStart()
  if (!incoming) return existing
  const space = !/\s$/.test(existing) && !/^\s/.test(incoming) && !/^[,.;:!?'"\])]/.test(incoming)
  return space ? `${existing} ${incoming}` : `${existing}${incoming}`
}

let counter = 0
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`

export function JoyPanel({ onClose }: { onClose: () => void }) {
  const store = useStore()
  const { user, data, offlineSession } = store
  const router = useRouter()
  const pathname = usePathname()

  const audioRef = useRef<HTMLAudioElement>(null)
  const liveRef = useRef<JoyLive | null>(null)
  const watcherRef = useRef<ScreenWatcher | null>(null)
  const orbRef = useRef<HTMLDivElement>(null)
  const micRingRef = useRef<HTMLSpanElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const lastActive = useRef(Date.now())

  const [phase, setPhase] = useState<Phase>('starting')
  const [problem, setProblem] = useState('')
  const [items, setItems] = useState<Item[]>([])
  const [mic, setMic] = useState(false)
  const [micBusy, setMicBusy] = useState(false)
  const [sight, setSight] = useState(true)
  const [compact, setCompact] = useState(false)
  const [activity, setActivity] = useState<'idle' | 'listening' | 'speaking' | 'thinking' | 'writing'>('idle')
  const [draft, setDraft] = useState('')
  const [attempt, setAttempt] = useState(0)

  const latest = useRef({ user, data, store, sight, router, mic })
  latest.current = { user, data, store, sight, router, mic }

  const touch = () => {
    lastActive.current = Date.now()
  }

  const addItem = useCallback((item: Item) => setItems((list) => [...list, item]), [])

  const note = useCallback((text: string) => {
    void liveRef.current?.say(`(Note from the app, not from the user: ${text})`)
  }, [])

  const propose = useCallback(
    (proposal: NewProposal) => {
      const full = { ...proposal, id: nextId('card'), state: 'open' } as Proposal
      addItem({ kind: 'card', id: full.id, proposal: full })
      setCompact(false)
    },
    [addItem],
  )

  const handleCall = useCallback(
    async (event: Extract<JoyWireEvent, { type: 'call' }>) => {
      const live = liveRef.current
      if (!live) return
      const { user: who, data: snapshot, sight: canSee, router: nav } = latest.current
      if (!who) return
      touch()
      setActivity('thinking')
      const label = STEP_LABEL[event.name]?.(event.args)
      if (label) addItem({ kind: 'step', id: nextId('step'), text: label })
      if (NEEDS_SIGHT.has(event.name) && !canSee) {
        await live.answer(event.id, event.name, { error: 'The user has turned off screen sight. Ask them to describe the screen or turn sight back on.' }, true)
        return
      }
      const outcome = await runTool(event.name, event.args, {
        user: who,
        data: snapshot,
        go: (path) => nav.push(path),
        propose,
      })
      const onForm = event.name === 'click_button' || event.name === 'fill_field'
      if (NAVIGATES.has(event.name) && !outcome.isError && (window.innerWidth < 640 || (onForm && window.innerWidth < 1280))) setCompact(true)
      await live.answer(event.id, event.name, outcome.result, outcome.isError)
      if (NAVIGATES.has(event.name)) window.setTimeout(() => void watcherRef.current?.now(), 700)
    },
    [addItem, propose],
  )

  const handleEvent = useCallback(
    (event: JoyWireEvent) => {
      touch()
      switch (event.type) {
        case 'transcript': {
          const who = event.source === 'user' ? 'user' : 'joy'
          if (who === 'joy') setActivity(latest.current.mic ? 'speaking' : 'writing')
          setItems((list) => {
            const index = list.findIndex((i) => i.kind === 'msg' && i.id === event.id)
            if (index === -1) {
              return [
                ...list,
                { kind: 'msg', id: event.id, who, text: event.final ? event.text.trimStart() : '', interim: event.final ? '' : event.text, done: false },
              ]
            }
            const next = [...list]
            const item = next[index] as Extract<Item, { kind: 'msg' }>
            next[index] = event.final ? { ...item, text: join(item.text, event.text), interim: '' } : { ...item, interim: event.text }
            return next
          })
          return
        }
        case 'transcript-end':
          setItems((list) =>
            list.map((i) => (i.kind === 'msg' && i.id === event.id ? { ...i, text: i.text || i.interim, interim: '', done: true } : i)),
          )
          return
        case 'interrupted':
          setActivity('listening')
          return
        case 'status':
          if (event.status === 'idle') setActivity('idle')
          if (event.status === 'in_progress') setActivity((a) => (a === 'speaking' ? a : 'thinking'))
          return
        case 'call':
          void handleCall(event)
          return
        case 'error':
          setProblem(event.message)
          return
      }
    },
    [handleCall],
  )

  const handleRef = useRef(handleEvent)
  handleRef.current = handleEvent

  const onPhase = useCallback((next: JoyPhase) => {
    if (next === 'ready') setPhase('ready')
    if (next === 'reconnecting') setPhase('reconnecting')
    if (next === 'closed') setPhase((p) => (p === 'resting' || p === 'error' ? p : 'resting'))
  }, [])

  useEffect(() => {
    let cancelled = false
    const begin = async () => {
      if (!navigator.onLine) {
        setPhase('offline')
        return
      }
      if (offlineSession) {
        setPhase('server')
        return
      }
      setPhase('starting')
      setProblem('')
      try {
        const { data: ticket } = await apiClient.post<JoyTicket>('/api/assistant/session', { page: window.location.pathname, voice: false })
        if (cancelled || !audioRef.current) return
        const live = new JoyLive(audioRef.current, { onEvent: (e) => handleRef.current(e), onPhase })
        liveRef.current = live
        await live.start(ticket)
        if (cancelled) {
          await live.stop()
          return
        }
        const watcher = new ScreenWatcher((frame) => live.showFrame(frame))
        watcherRef.current = watcher
        if (latest.current.sight) watcher.start()
        lastActive.current = Date.now()
        const first = latest.current.user?.name.split(' ')[0] ?? ''
        const hour = new Date().getHours()
        const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'
        await live.say(
          `(Note from the app, not from the user: ${first} just opened Joy on the ${pageName(window.location.pathname)} page. It is ${part} for them now. Greet them by name in one short, warm sentence that fits the ${part}, and ask how you can help.)`,
        )
      } catch (error) {
        if (cancelled) return
        setPhase('error')
        setProblem(errorMessage(error))
      }
    }
    void begin()
    const leave = () => void liveRef.current?.stop()
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      cancelled = true
      watcherRef.current?.stop()
      watcherRef.current = null
      const live = liveRef.current
      liveRef.current = null
      void live?.stop()
      clearSpotlight()
    }
  }, [attempt, offlineSession, onPhase])

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (phase !== 'ready' || Date.now() - lastActive.current < IDLE_MS) return
      watcherRef.current?.stop()
      void liveRef.current?.stop()
      setMic(false)
      setCompact(false)
      setPhase('resting')
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    let frame = 0
    let tick = 0
    const loop = () => {
      const live = liveRef.current
      const { user: u, joy } = live ? live.levels() : { user: 0, joy: 0 }
      const strength = Math.max(u, joy)
      if (orbRef.current) {
        orbRef.current.style.transform = `scale(${1 + strength * 0.18})`
        orbRef.current.style.boxShadow = `0 0 0 ${2 + strength * 10}px rgb(var(--bg-gold-400) / ${0.12 + strength * 0.35})`
      }
      if (micRingRef.current) micRingRef.current.style.transform = `scale(${1 + u * 0.6})`
      tick += 1
      if (tick % 15 === 0) {
        if (joy > 0.05) setActivity('speaking')
        else if (u > 0.08) setActivity('listening')
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [items])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    clearSpotlight()
  }, [pathname])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('joy-docked', !compact)
    return () => root.classList.remove('joy-docked')
  }, [compact])

  const toggleMic = async () => {
    const live = liveRef.current
    if (!live || micBusy) return
    touch()
    setMicBusy(true)
    try {
      const on = await live.setMic(!mic)
      live.setVoice(on)
      setMic(on)
      setCompact(on)
      setActivity(on ? 'listening' : 'idle')
      setProblem('')
    } catch {
      setProblem('Joy cannot hear you. Allow the microphone for this site, then tap the mic again.')
    } finally {
      setMicBusy(false)
    }
  }

  const toggleSight = () => {
    const next = !sight
    setSight(next)
    if (next) watcherRef.current?.start()
    else watcherRef.current?.stop()
  }

  const send = async (text: string) => {
    const clean = text.trim()
    if (!clean || !liveRef.current || phase !== 'ready') return
    touch()
    addItem({ kind: 'msg', id: nextId('typed'), who: 'user', text: clean, interim: '', done: true })
    setDraft('')
    setActivity('thinking')
    await liveRef.current.say(clean)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void send(draft)
  }

  const updateCard = (id: string, patch: Partial<Proposal>) => {
    setItems((list) => list.map((i) => (i.kind === 'card' && i.id === id ? { ...i, proposal: { ...i.proposal, ...patch } as Proposal } : i)))
  }

  const saveCard = async (proposal: Proposal) => {
    touch()
    updateCard(proposal.id, { state: 'saving', error: undefined })
    const { store: s } = latest.current
    const result = await commitProposal(proposal, {
      setAttendance: s.setAttendance,
      saveScores: s.saveScores,
      saveRemark: s.saveRemark,
      saveHeadRemark: s.saveHeadRemark,
      addDisciplineLog: s.addDisciplineLog,
    })
    updateCard(proposal.id, result.ok ? { state: 'saved' } : { state: 'failed', error: result.message })
    note(result.ok ? `the user tapped Save. ${result.message}` : `the user tapped Save but it failed: ${result.message}`)
    if (result.ok && proposal.kind === 'event') void s.refresh()
    if (result.ok) shrinkIfTalking()
  }

  const cancelCard = (proposal: Proposal) => {
    touch()
    updateCard(proposal.id, { state: 'cancelled' })
    note('the user cancelled that card. Nothing was saved.')
    shrinkIfTalking()
  }

  const shrinkIfTalking = () => {
    window.setTimeout(() => latest.current.mic && setCompact(true), 1500)
  }

  const wake = () => {
    setItems((list) => list.filter((i) => i.kind !== 'step'))
    setMic(false)
    setCompact(false)
    setAttempt((n) => n + 1)
  }

  const ready = phase === 'ready'
  const status =
    phase === 'starting'
      ? 'Waking up…'
      : phase === 'reconnecting'
        ? 'Reconnecting…'
        : phase === 'resting'
          ? 'Resting'
          : phase === 'offline'
            ? 'Needs internet'
            : phase === 'server'
              ? 'Server not answering'
              : phase === 'error'
              ? 'Could not start'
              : activity === 'speaking'
                ? 'Speaking'
                : activity === 'listening'
                  ? 'Listening'
                  : activity === 'writing'
                    ? 'Writing'
                    : activity === 'thinking'
                    ? 'Working on it'
                    : mic
                      ? 'Listening'
                      : 'Ready'
  const ideas = user ? IDEAS[user.role] : []
  const empty = !items.some((i) => i.kind === 'msg' && i.who === 'user')

  return (
    <div
      data-joy-ui=""
      role="dialog"
      aria-label="Joy, the school assistant"
      className={cn(
        'joy-sheet no-print fixed z-[60] flex flex-col overflow-hidden border border-ink-200 bg-surface shadow-lift',
        compact
          ? 'inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] rounded-full sm:inset-x-auto sm:right-4 sm:w-[340px] lg:bottom-4'
          : 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-3xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[min(660px,calc(100dvh-2rem))] sm:max-h-none sm:w-[400px] sm:rounded-3xl',
      )}
    >
      <audio ref={audioRef} autoPlay playsInline className="hidden" />

      <div className={cn('flex items-center gap-3 px-4', compact ? 'py-2.5' : 'border-b border-ink-100 py-3')}>
        <button
          type="button"
          onClick={() => setCompact((c) => !c)}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
          aria-label={compact ? 'Show the conversation' : 'Make Joy smaller'}
        >
          {ready && <span className="joy-breathe absolute inset-0 rounded-full bg-gold-400/40" aria-hidden="true" />}
          <div ref={orbRef} className="joy-orb relative flex h-10 w-10 items-center justify-center rounded-full bg-navy-950">
            <Logo className="h-7 w-7" />
          </div>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-tight text-ink-950">Joy</p>
          <p className="flex items-center gap-1.5 text-[12px] text-ink-500" aria-live="polite">
            {(phase === 'starting' || phase === 'reconnecting' || (ready && activity === 'thinking')) && (
              <span className="inline-flex gap-0.5" aria-hidden="true">
                <span className="joy-dot h-1 w-1 rounded-full bg-gold-500" />
                <span className="joy-dot h-1 w-1 rounded-full bg-gold-500 [animation-delay:150ms]" />
                <span className="joy-dot h-1 w-1 rounded-full bg-gold-500 [animation-delay:300ms]" />
              </span>
            )}
            <span className="shrink-0">{status}</span>
            {ready && sight && <span className="hidden truncate text-ink-400 sm:inline">· sees your screen</span>}
          </p>
        </div>
        {compact ? (
          <>
            {ready && <MicButton on={mic} busy={micBusy} onClick={toggleMic} ringRef={micRingRef} small />}
            <IconButton label="Show the conversation" onClick={() => setCompact(false)}>
              <Maximize2 className="h-4 w-4" />
            </IconButton>
          </>
        ) : (
          <>
            <IconButton label={sight ? 'Stop Joy seeing your screen' : 'Let Joy see your screen'} onClick={toggleSight} active={sight}>
              {sight ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </IconButton>
            <IconButton label="Make Joy smaller" onClick={() => setCompact(true)}>
              <ChevronDown className="h-4 w-4" />
            </IconButton>
          </>
        )}
        <IconButton label="Close Joy" onClick={onClose}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>

      {!compact && (
        <>
          <div ref={listRef} className="min-h-[220px] flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
            {phase === 'offline' && (
              <Notice icon={<WifiOff className="h-4 w-4" />} title="Joy needs internet">
                Everything else keeps working offline. Open Joy again when you have a signal.
              </Notice>
            )}
            {phase === 'server' && (
              <Notice icon={<WifiOff className="h-4 w-4" />} title="Joy can’t reach the school server" action={<RetryButton onClick={wake} />}>
                Your internet works, but the school server is not answering. Everything else keeps working with the data saved on this phone.
              </Notice>
            )}
            {phase === 'error' && (
              <Notice icon={<AlertTriangle className="h-4 w-4" />} title="Joy could not start" action={<RetryButton onClick={wake} />}>
                {problem || 'Please try again.'}
              </Notice>
            )}
            {phase === 'resting' && (
              <Notice icon={<Check className="h-4 w-4" />} title="Joy is resting" action={<RetryButton onClick={wake} label="Wake Joy" />}>
                She stopped after a quiet spell, so nothing is being heard or seen.
              </Notice>
            )}

            {items.map((item) => {
              if (item.kind === 'step') {
                return (
                  <p key={item.id} className="flex items-center gap-1.5 pl-9 text-[11.5px] text-ink-400">
                    <MousePointerClick className="h-3 w-3" aria-hidden="true" />
                    {item.text}
                  </p>
                )
              }
              if (item.kind === 'card') {
                return (
                  <div key={item.id} className="pl-9">
                    <ProposalCard
                      proposal={item.proposal}
                      onChange={(patch) => updateCard(item.id, patch)}
                      onSave={() => void saveCard(item.proposal)}
                      onCancel={() => cancelCard(item.proposal)}
                    />
                  </div>
                )
              }
              const text = item.text || item.interim
              if (!text) return null
              if (item.who === 'user') {
                return (
                  <div key={item.id} className="flex justify-end">
                    <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-navy-950 px-3.5 py-2 text-[14px] leading-relaxed text-white">
                      {item.text}
                      {item.interim && <span className="text-white/60">{item.text ? ' ' : ''}{item.interim}</span>}
                    </p>
                  </div>
                )
              }
              return (
                <div key={item.id} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-950">
                    <Logo className="h-5 w-5" />
                  </span>
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-md bg-ink-100 px-3.5 py-2 text-[14px] leading-relaxed text-ink-900">
                    {item.text}
                    {item.interim && <span className="text-ink-400">{item.text ? ' ' : ''}{item.interim}</span>}
                  </p>
                </div>
              )
            })}

            {ready && empty && ideas.length > 0 && (
              <div className="flex flex-wrap gap-2 pl-9 pt-1">
                {ideas.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => void send(idea)}
                    className="rounded-full border border-ink-200 bg-surface px-3 py-1.5 text-[12.5px] text-ink-700 transition-colors hover:border-gold-400 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            )}
          </div>

          {problem && ready && (
            <p role="alert" className="mx-4 mb-2 rounded-xl bg-red-50 px-3 py-2 text-[12.5px] text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {problem}
            </p>
          )}

          <form onSubmit={submit} className="flex items-center gap-2 border-t border-ink-100 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <MicButton on={mic} busy={micBusy} disabled={!ready} onClick={toggleMic} ringRef={micRingRef} />
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              disabled={!ready}
              placeholder={ready ? (mic ? 'Speak, or type here' : 'Type to Joy') : 'Joy is not ready'}
              aria-label="Message to Joy"
              enterKeyHint="send"
              className="min-w-0 flex-1 rounded-xl border border-ink-200 bg-paper px-3.5 py-2.5 text-base text-ink-950 placeholder:text-ink-400 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-400/15 disabled:opacity-60 sm:text-sm"
            />
            <button
              type="submit"
              disabled={!ready || !draft.trim()}
              aria-label="Send to Joy"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-950 text-white transition-colors hover:bg-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:opacity-40"
            >
              <SendHorizonal className="h-4 w-4" />
            </button>
          </form>
        </>
      )}
    </div>
  )
}

function IconButton({
  label,
  onClick,
  children,
  active,
  className,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  active?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400',
        className,
      )}
    >
      {children}
    </button>
  )
}

function MicButton({
  on,
  busy,
  disabled,
  onClick,
  ringRef,
  small,
}: {
  on: boolean
  busy: boolean
  disabled?: boolean
  onClick: () => void
  ringRef: React.RefObject<HTMLSpanElement>
  small?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      aria-pressed={on}
      aria-label={on ? 'Turn the microphone off' : 'Talk to Joy with your voice'}
      title={on ? 'Microphone on' : 'Talk with your voice'}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 disabled:opacity-40',
        small ? 'h-9 w-9' : 'h-11 w-11',
        on ? 'bg-gold-600 text-white' : 'border border-ink-200 bg-surface text-ink-700 hover:bg-ink-100',
      )}
    >
      {on && <span ref={ringRef} className="absolute inset-0 rounded-full bg-gold-400/35 transition-transform duration-75" aria-hidden="true" />}
      {busy ? <Loader2 className="relative h-4 w-4 animate-spin" /> : on ? <Mic className="relative h-4 w-4" /> : <MicOff className="relative h-4 w-4" />}
    </button>
  )
}

function Notice({ icon, title, children, action }: { icon: React.ReactNode; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-paper p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink-950">
        {icon}
        {title}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-600">{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

function RetryButton({ onClick, label = 'Try again' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-xl bg-navy-950 px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-navy-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
    >
      <RotateCcw className="h-3.5 w-3.5" />
      {label}
    </button>
  )
}
