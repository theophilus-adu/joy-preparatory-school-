class JoyMic extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = sampleRate / 16000
    this.sum = 0
    this.count = 0
    this.needed = this.step
    this.chunk = new Int16Array(1600)
    this.filled = 0
  }

  push(value) {
    const sample = Math.max(-1, Math.min(1, value))
    this.chunk[this.filled++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
    if (this.filled === this.chunk.length) {
      this.port.postMessage(this.chunk.buffer, [this.chunk.buffer])
      this.chunk = new Int16Array(1600)
      this.filled = 0
    }
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0]
    if (!channel) return true
    for (let i = 0; i < channel.length; i++) {
      this.sum += channel[i]
      this.count += 1
      if (this.count >= this.needed) {
        this.push(this.sum / this.count)
        this.sum = 0
        this.needed += this.step - this.count
        this.count = 0
      }
    }
    return true
  }
}

registerProcessor('joy-mic', JoyMic)
