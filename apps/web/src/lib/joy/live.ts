import { GoogleGenAI, Modality, type LiveServerMessage, type Session } from '@google/genai'

export interface JoyTicket {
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

const MIC: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
const OUTPUT_RATE = 24000
const MAX_RETRIES = 3

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

function fromBase64(data: string) {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function plainReason(reason: string) {
  if (/billing|free tier/i.test(reason)) {
    return 'Google turned Joy down because the school’s Gemini key has no billing set up. Ask the administrator to turn on billing for the key in Google AI Studio.'
  }
  if (/quota|rate limit|resource.?exhausted/i.test(reason)) {
    return 'Joy has reached the school’s Google usage limit for now. Try again later, or ask the administrator to raise the Gemini plan.'
  }
  return 'Joy lost her connection to Google. Check the internet and try again.'
}

export class JoyLive {
  private ai: GoogleGenAI | null = null
  private ticket: JoyTicket | null = null
  private session: Session | null = null
  private audioCtx: AudioContext | null = null
  private output: MediaStreamAudioDestinationNode | null = null
  private joyMeter: AnalyserNode | null = null
  private micMeter: AnalyserNode | null = null
  private mic: MediaStreamTrack | null = null
  private micSource: MediaStreamAudioSourceNode | null = null
  private micNode: AudioNode | null = null
  private playing = new Set<AudioBufferSourceNode>()
  private playAt = 0
  private handle: string | undefined
  private closing = false
  private voice = false
  private retries = 0
  private turn = 0
  private userId = ''
  private joyId = ''
  private ready: { resolve: () => void; reject: (error: Error) => void } | null = null
  private connection = 0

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
    this.output = this.audioCtx.createMediaStreamDestination()
    this.joyMeter = this.audioCtx.createAnalyser()
    this.joyMeter.fftSize = 256
    this.joyMeter.connect(this.output)
    this.audioEl.srcObject = this.output.stream
    void this.audioEl.play().catch(() => undefined)
    this.ai = new GoogleGenAI({ apiKey: ticket.authToken, httpOptions: { apiVersion: 'v1beta' } })
    await this.open()
    this.handlers.onPhase('ready')
  }

  private async open() {
    if (!this.ai || !this.ticket) throw new Error('Joy is not ready')
    const mine = ++this.connection
    const settled = new Promise<void>((resolve, reject) => {
      this.ready = { resolve, reject }
    })
    const timer = window.setTimeout(() => this.ready?.reject(new Error('Joy took too long to connect. Try again.')), 20_000)
    try {
      this.session = await this.ai.live.connect({
        model: this.ticket.model,
        config: { responseModalities: [Modality.AUDIO], sessionResumption: { handle: this.handle } },
        callbacks: {
          onmessage: (message) => mine === this.connection && this.receive(message),
          onerror: () => undefined,
          onclose: (event) => mine === this.connection && this.closed(event.reason ?? ''),
        },
      })
      await settled
    } finally {
      window.clearTimeout(timer)
      this.ready = null
    }
  }

  levels() {
    return { user: level(this.micMeter), joy: level(this.joyMeter) }
  }

  async setMic(on: boolean): Promise<boolean> {
    if (on === this.micOn) return this.micOn
    const ctx = this.audioCtx
    if (!ctx) return false
    if (on) {
      const media = await navigator.mediaDevices.getUserMedia({ audio: MIC })
      const track = media.getAudioTracks()[0]
      if (ctx.state === 'suspended') await ctx.resume()
      const source = ctx.createMediaStreamSource(new MediaStream([track]))
      const send = (chunk: ArrayBuffer) => {
        if (this.closing || !this.session || !this.mic) return
        this.session.sendRealtimeInput({ audio: { data: toBase64(chunk), mimeType: 'audio/pcm;rate=16000' } })
      }
      this.micNode = await this.capture(ctx, source, send)
      this.micMeter = ctx.createAnalyser()
      this.micMeter.fftSize = 256
      source.connect(this.micMeter)
      this.mic = track
      this.micSource = source
      return true
    }
    this.releaseMic()
    if (!this.closing) this.session?.sendRealtimeInput({ audioStreamEnd: true })
    return false
  }

  private async capture(ctx: AudioContext, source: MediaStreamAudioSourceNode, send: (chunk: ArrayBuffer) => void): Promise<AudioNode> {
    try {
      await ctx.audioWorklet.addModule('/joy-mic.js')
      const node = new AudioWorkletNode(ctx, 'joy-mic')
      node.port.onmessage = (event: MessageEvent<ArrayBuffer>) => send(event.data)
      source.connect(node)
      return node
    } catch {
      const shrink = new Downsampler(ctx.sampleRate, send)
      const node = ctx.createScriptProcessor(4096, 1, 1)
      const mute = ctx.createGain()
      mute.gain.value = 0
      node.onaudioprocess = (event) => shrink.add(event.inputBuffer.getChannelData(0))
      source.connect(node)
      node.connect(mute)
      mute.connect(ctx.destination)
      return node
    }
  }

  private releaseMic() {
    if (this.micNode instanceof AudioWorkletNode) this.micNode.port.close()
    if (this.micNode instanceof ScriptProcessorNode) this.micNode.onaudioprocess = null
    this.micNode?.disconnect()
    this.micSource?.disconnect()
    this.mic?.stop()
    this.mic = null
    this.micNode = null
    this.micSource = null
    this.micMeter = null
  }

  setVoice(on: boolean) {
    this.voice = on
    if (!on) this.silence()
  }

  async say(message: string) {
    const clean = message.trim()
    if (!clean || !this.session || this.closing) return
    this.endUser()
    this.handlers.onEvent({ type: 'status', status: 'in_progress' })
    this.session.sendClientContent({ turns: [{ role: 'user', parts: [{ text: clean }] }], turnComplete: true })
  }

  async showFrame(jpegBase64: string) {
    if (!this.session || this.closing) return
    this.session.sendRealtimeInput({ video: { data: jpegBase64, mimeType: 'image/jpeg' } })
  }

  async answer(id: string, name: string, result: unknown, isError = false) {
    if (!this.session || this.closing) return
    this.session.sendToolResponse({
      functionResponses: [{ id, name, response: isError ? { error: result } : { output: result } }],
    })
  }

  async stop() {
    if (this.closing) return
    this.closing = true
    const session = this.session
    this.session = null
    quietly(() => session?.close())
    this.release()
    this.handlers.onPhase('closed')
  }

  private release() {
    this.releaseMic()
    this.silence()
    this.joyMeter = null
    this.output = null
    void this.audioCtx?.close().catch(() => undefined)
    this.audioCtx = null
    this.audioEl.srcObject = null
  }

  private closed(reason: string) {
    if (this.ready) {
      this.ready.reject(new Error(plainReason(reason)))
      return
    }
    if (this.closing) return
    void this.reconnect(reason)
  }

  private async reconnect(reason: string) {
    this.session = null
    if (!this.handle || this.retries >= MAX_RETRIES) {
      this.handlers.onEvent({ type: 'error', message: plainReason(reason) })
      this.finish()
      return
    }
    this.retries += 1
    this.silence()
    this.handlers.onPhase('reconnecting')
    try {
      await this.open()
      if (this.closing) return
      this.handlers.onPhase('ready')
    } catch (error) {
      if (this.closing) return
      this.handlers.onEvent({ type: 'error', message: error instanceof Error ? error.message : plainReason(reason) })
      this.finish()
    }
  }

  private finish() {
    if (this.closing) return
    this.closing = true
    this.release()
    this.handlers.onPhase('closed')
  }

  private silence() {
    for (const source of this.playing) quietly(() => source.stop())
    this.playing.clear()
    this.playAt = 0
  }

  private play(data: string) {
    const ctx = this.audioCtx
    if (!ctx || !this.joyMeter || !this.voice) return
    const bytes = fromBase64(data)
    const samples = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2))
    if (!samples.length) return
    const buffer = ctx.createBuffer(1, samples.length, OUTPUT_RATE)
    const channel = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 0x8000
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(this.joyMeter)
    const at = Math.max(ctx.currentTime + 0.02, this.playAt)
    source.start(at)
    this.playAt = at + buffer.duration
    this.playing.add(source)
    source.onended = () => this.playing.delete(source)
  }

  private endUser() {
    if (!this.userId) return
    this.handlers.onEvent({ type: 'transcript-end', id: this.userId })
    this.userId = ''
  }

  private endJoy() {
    if (!this.joyId) return
    this.handlers.onEvent({ type: 'transcript-end', id: this.joyId })
    this.joyId = ''
  }

  private receive(message: LiveServerMessage) {
    if (message.setupComplete) {
      this.ready?.resolve()
      return
    }
    if (message.sessionResumptionUpdate?.resumable && message.sessionResumptionUpdate.newHandle) {
      this.handle = message.sessionResumptionUpdate.newHandle
      this.retries = 0
    }
    if (message.goAway && this.session) {
      const old = this.session
      this.session = null
      void this.reconnect('').then(() => quietly(() => old.close()))
      return
    }
    if (message.toolCall?.functionCalls) {
      this.endUser()
      for (const call of message.toolCall.functionCalls) {
        if (call.id && call.name) this.handlers.onEvent({ type: 'call', id: call.id, name: call.name, args: call.args ?? {} })
      }
    }
    const content = message.serverContent
    if (!content) return
    if (content.interrupted) {
      this.silence()
      this.endJoy()
      this.handlers.onEvent({ type: 'interrupted' })
    }
    const heard = content.inputTranscription?.text
    if (heard) {
      if (!this.userId) {
        this.endJoy()
        this.turn += 1
        this.userId = `user-${this.turn}`
        this.handlers.onEvent({ type: 'status', status: 'in_progress' })
      }
      this.handlers.onEvent({ type: 'transcript', id: this.userId, source: 'user', text: heard, final: true })
    }
    for (const part of content.modelTurn?.parts ?? []) {
      if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) this.play(part.inlineData.data)
    }
    const said = content.outputTranscription?.text
    if (said) {
      this.endUser()
      if (!this.joyId) {
        this.turn += 1
        this.joyId = `joy-${this.turn}`
      }
      this.handlers.onEvent({ type: 'transcript', id: this.joyId, source: 'model', text: said, final: true })
    }
    if (content.turnComplete) {
      this.endUser()
      this.endJoy()
      this.handlers.onEvent({ type: 'status', status: 'idle' })
    }
  }
}

class Downsampler {
  private readonly step: number
  private sum = 0
  private count = 0
  private needed: number
  private chunk = new Int16Array(1600)
  private filled = 0

  constructor(
    rate: number,
    private readonly send: (chunk: ArrayBuffer) => void,
  ) {
    this.step = rate / 16000
    this.needed = this.step
  }

  add(input: Float32Array) {
    for (let i = 0; i < input.length; i++) {
      this.sum += input[i]
      this.count += 1
      if (this.count < this.needed) continue
      const sample = Math.max(-1, Math.min(1, this.sum / this.count))
      this.chunk[this.filled++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
      this.sum = 0
      this.needed += this.step - this.count
      this.count = 0
      if (this.filled === this.chunk.length) {
        this.send(this.chunk.buffer)
        this.chunk = new Int16Array(1600)
        this.filled = 0
      }
    }
  }
}

function quietly(action: () => void) {
  try {
    action()
  } catch (error) {
    return error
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
