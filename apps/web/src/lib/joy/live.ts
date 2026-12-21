import { GoogleGenAI, InteractionWebRTCTransport, type InteractionWebRTCConnection } from '@google/genai'

export interface JoyTicket {
  interactionId: string
  authToken: string
  expiresAt: string
  model: string
  tools: string[]
}

export type JoyPhase = 'connecting' | 'ready' | 'reconnecting' | 'closed'

export type JoyWireEvent =
  | { type: 'transcript'; id: string; source: 'user' | 'model'; text: string; final: boolean }
  | { type: 'transcript-end'; id: string }
  | { type: 'interrupted' }
  | { type: 'status'; status: string }
  | { type: 'call'; id: string; name: string; args: Record<string, unknown> }
  | { type: 'error'; message: string }

interface Handlers {
  onEvent: (event: JoyWireEvent) => void
  onPhase: (phase: JoyPhase) => void
}

type Wire = Record<string, unknown> & { event_type?: string }

const MIC: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function text(value: unknown) {
  return typeof value === 'string' ? value : ''
}

export class JoyLive {
  private ai: GoogleGenAI | null = null
  private ticket: JoyTicket | null = null
  private session: InteractionWebRTCConnection | null = null
  private transport: InteractionWebRTCTransport | null = null
  private stream = new MediaStream()
  private audioCtx: AudioContext | null = null
  private silent: MediaStreamTrack | null = null
  private mic: MediaStreamTrack | null = null
  private micMeter: AnalyserNode | null = null
  private joyMeter: AnalyserNode | null = null
  private joySource: MediaStreamAudioSourceNode | null = null
  private sources = new Map<string, 'user' | 'model'>()
  private closing = false

  constructor(
    private readonly audioEl: HTMLAudioElement,
    private readonly handlers: Handlers,
  ) {}

  get micOn() {
    return this.mic !== null
  }

  async start(ticket: JoyTicket) {
    this.ticket = ticket
    this.closing = false
    this.handlers.onPhase('connecting')
    this.audioCtx = new AudioContext()
    const destination = this.audioCtx.createMediaStreamDestination()
    this.silent = destination.stream.getAudioTracks()[0]
    this.stream = new MediaStream([this.silent])
    this.ai = new GoogleGenAI({ apiKey: ticket.authToken, apiVersion: 'v1beta' })
    await this.open()
    this.handlers.onPhase('ready')
    void this.receive()
  }

  private async open() {
    if (!this.ai || !this.ticket) throw new Error('Joy is not ready')
    const transport = new InteractionWebRTCTransport({ mediaStream: this.stream, audioElement: this.audioEl })
    const session = await this.ai.interactions.connect(
      this.ticket.interactionId,
      { transport, api_version: 'v1beta' },
      { timeout_ms: 30_000 },
    )
    this.transport = transport
    this.session = session
    await this.applyAudio()
    this.watchJoyAudio()
  }

  private async applyAudio() {
    const pc = this.transport?.peerConnection as RTCPeerConnection | undefined
    const sender = pc?.getTransceivers().find((t) => t.sender.track?.kind === 'audio' || t.receiver.track?.kind === 'audio')?.sender
    if (sender) await sender.replaceTrack(this.mic)
  }

  private watchJoyAudio() {
    const remote = this.transport?.remoteMediaStream as MediaStream | undefined
    if (!this.audioCtx || !remote || remote.getAudioTracks().length === 0) return
    this.joySource?.disconnect()
    this.joySource = this.audioCtx.createMediaStreamSource(remote)
    this.joyMeter = this.audioCtx.createAnalyser()
    this.joyMeter.fftSize = 256
    this.joySource.connect(this.joyMeter)
  }

  levels() {
    if (!this.joyMeter) this.watchJoyAudio()
    return { user: level(this.micMeter), joy: level(this.joyMeter) }
  }

  async setMic(on: boolean): Promise<boolean> {
    if (on === this.micOn) return this.micOn
    if (on) {
      const media = await navigator.mediaDevices.getUserMedia({ audio: MIC })
      const track = media.getAudioTracks()[0]
      this.mic = track
      await this.applyAudio()
      if (this.audioCtx) {
        this.micMeter = this.audioCtx.createAnalyser()
        this.micMeter.fftSize = 256
        this.audioCtx.createMediaStreamSource(new MediaStream([track])).connect(this.micMeter)
      }
      if (this.audioCtx?.state === 'suspended') await this.audioCtx.resume()
      return true
    }
    const track = this.mic
    this.mic = null
    this.micMeter = null
    await this.applyAudio()
    track?.stop()
    return false
  }

  setSpeaker(on: boolean) {
    this.audioEl.muted = !on
  }

  async say(message: string) {
    const clean = message.trim()
    if (!clean || !this.session) return
    await this.session.send(clean)
  }

  async showFrame(jpegBase64: string) {
    if (!this.session || this.closing) return
    await this.session.send({ event_type: 'input.video.append', mime_type: 'image/jpeg', data: jpegBase64 })
  }

  async answer(id: string, name: string, result: unknown, isError = false) {
    if (!this.session || this.closing) return
    await this.session.send({ event_type: 'function_result', call_id: id, name, is_error: isError, result })
  }

  async stop() {
    if (this.closing) return
    this.closing = true
    const session = this.session
    this.session = null
    try {
      await session?.cancel()
    } catch {
      session?.detach()
    }
    this.release()
    this.handlers.onPhase('closed')
  }

  private release() {
    this.mic?.stop()
    this.mic = null
    this.silent?.stop()
    this.silent = null
    this.joySource?.disconnect()
    this.joySource = null
    this.micMeter = null
    this.joyMeter = null
    void this.audioCtx?.close().catch(() => undefined)
    this.audioCtx = null
    this.audioEl.srcObject = null
    this.transport = null
  }

  private async receive() {
    while (!this.closing && this.session) {
      const current = this.session
      let reconnect = false
      try {
        for await (const raw of current.receive()) {
          if (this.closing) break
          const outcome = this.handle(raw as unknown as Wire)
          if (outcome === 'reconnect') {
            reconnect = true
            break
          }
          if (outcome === 'end') break
        }
      } catch (error) {
        if (!this.closing) this.handlers.onEvent({ type: 'error', message: error instanceof Error ? error.message : String(error) })
      }
      if (this.closing) return
      if (!reconnect) break
      this.handlers.onPhase('reconnecting')
      try {
        current.detach()
        await this.open()
        this.handlers.onPhase('ready')
      } catch {
        break
      }
    }
    if (!this.closing) {
      this.closing = true
      this.session = null
      this.release()
      this.handlers.onPhase('closed')
    }
  }

  private handle(event: Wire): 'go' | 'reconnect' | 'end' {
    const kind = event.event_type
    const id = text(event.transcript_id)
    switch (kind) {
      case 'output.transcript.start': {
        this.sources.set(id, event.source === 'user' ? 'user' : 'model')
        return 'go'
      }
      case 'output.transcript.delta': {
        const value = text(event.text) || text(record(event.delta).text)
        if (!value) return 'go'
        const source = event.source === 'user' || event.source === 'model' ? event.source : this.sources.get(id) ?? 'model'
        this.handlers.onEvent({
          type: 'transcript',
          id: id || `stream-${source}`,
          source,
          text: value,
          final: event.transcription_type !== 'interim',
        })
        return 'go'
      }
      case 'output.transcript.stop':
        this.handlers.onEvent({ type: 'transcript-end', id })
        return 'go'
      case 'output.interrupted':
        this.handlers.onEvent({ type: 'interrupted' })
        return 'go'
      case 'output.audio.start':
        this.watchJoyAudio()
        return 'go'
      case 'interaction.status_update':
        if (typeof event.status === 'string') this.handlers.onEvent({ type: 'status', status: event.status })
        return 'go'
      case 'function_call': {
        const callId = text(event.call_id)
        const name = text(event.name)
        if (callId && name) this.handlers.onEvent({ type: 'call', id: callId, name, args: record(event.arguments ?? event.args) })
        return 'go'
      }
      case 'interaction.requires_reconnection':
        return 'reconnect'
      case 'interaction.completed':
      case 'interaction.cancelled':
      case 'interaction.canceled':
        return 'end'
      case 'error': {
        const message = text(record(event.error).message) || text(event.message) || 'Joy had a problem'
        this.handlers.onEvent({ type: 'error', message })
        return 'go'
      }
      default:
        return 'go'
    }
  }
}

function level(meter: AnalyserNode | null) {
  if (!meter) return 0
  const data = new Uint8Array(meter.fftSize)
  meter.getByteTimeDomainData(data)
  let sum = 0
  for (const value of data) {
    const centred = (value - 128) / 128
    sum += centred * centred
  }
  return Math.min(1, Math.sqrt(sum / data.length) * 4)
}
