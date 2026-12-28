import { Foley } from './foley.js'

// Two halves of one night watch. The second pass answers the first a little higher.
// Each row holds the bass, three sustained voices and a four-note bell phrase.
const SCORE = [
  [38, 57, 62, 64, [69, 76, 0, 72]],
  [34, 57, 60, 65, [0, 0, 69, 67]],
  [41, 57, 60, 64, [65, 72, 0, 0]],
  [36, 55, 62, 64, [67, 0, 0, 0]],
  [38, 57, 62, 65, [69, 76, 77, 0]],
  [31, 58, 62, 65, [0, 74, 0, 69]],
  [34, 57, 60, 65, [72, 65, 0, 67]],
  [33, 55, 62, 64, [64, 0, 0, 0]],
]
const hz = (note) => 440 * 2 ** ((note - 69) / 12)
const BEAT = 60 / 69

export class Sound {
  enabled = true
  playing = false
  danger = 0
  voices = new Set()
  beat = 0

  // Only call from a gesture. Audio is optional, including when the device
  // denies a context or interrupts it while the game is in the background.
  unlock() {
    if (this.unavailable) return
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return
        this.ctx = new Audio()
        const ctx = this.ctx
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -14
        limiter.ratio.value = 6
        limiter.knee.value = 6
        limiter.connect(ctx.destination)
        this.master = ctx.createGain()
        this.master.gain.value = this.enabled ? 1 : 0
        this.master.connect(limiter)
        this.bed = ctx.createGain()
        this.bed.gain.value = 0
        this.bed.connect(this.master)
        this.tape = ctx.createPeriodicWave(
          new Float32Array(7),
          new Float32Array([0, 1, 0.29, 0.15, 0.055, 0.03, 0.015]),
        )
        this.static = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate)
        const data = this.static.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        this.sync()
      }
      if (this.enabled) this.foley ??= new Foley(this.ctx, this.master)
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      this.unavailable = true
      this.ctx?.close().catch(() => {})
      this.ctx = null
    }
  }

  setSpeech(active) {
    if (this.speech === active) return
    this.speech = active
    if (this.timer != null)
      this.bed.gain.setTargetAtTime(active ? 0.16 : 0.68, this.ctx.currentTime, active ? 0.016 : 0.38)
  }

  sync({ enabled = this.enabled, playing = this.playing, danger = this.danger } = {}) {
    const changed = this.enabled !== enabled
    this.enabled = enabled
    this.playing = playing
    this.danger = Math.min(1, Math.max(0, Number(danger) || 0))
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (!enabled) this.foley?.stop()
    else if (changed) this.foley ??= new Foley(this.ctx, this.master)
    if (changed) this.master.gain.setTargetAtTime(enabled ? 1 : 0, now, 0.008)
    if (enabled && playing) {
      if (this.timer == null) {
        // Resume at the next chord instead of repeating the intro after each hold.
        this.beat = Math.ceil(this.beat / 8) * 8
        this.nextBeat = now + 0.05
        this.bed.gain.setTargetAtTime(this.speech ? 0.16 : 0.68, now, 0.12)
        this.schedule()
        this.timer = setInterval(() => this.schedule(), 120)
      }
    } else if (this.timer != null || (changed && !enabled)) {
      clearInterval(this.timer)
      this.timer = null
      this.bed.gain.setTargetAtTime(0, now, 0.025)
      for (const source of this.voices) {
        if (!enabled || source.music) source.stop(now + (enabled ? 0.15 : 0.05))
      }
    }
  }

  // Schedule against the audio clock. Drop missed beats after a stalled tab.
  schedule() {
    const now = this.ctx.currentTime
    if (this.nextBeat < now) this.nextBeat = now + 0.02
    if (this.nextBeat > now + 0.32) return
    const time = this.nextBeat
    const beat = this.beat % 8
    const [root, a, b, c, phrase] = SCORE[Math.floor(this.beat / 8) % SCORE.length]
    const pad = (note, amp, delay, length, attack, detune = 1, pan = 0) =>
      this.tone(time + delay, hz(note) * detune, amp, length, attack, this.tape, true, pan)
    if (beat === 0) {
      pad(root, 0.054, 0, 9, 0.68)
      pad(root + 12, 0.016, 0.18, 8, 1.3, 0.998)
      const voices = [a, b, c]
      voices.forEach((note, i) => pad(note, 0.022, i * 0.23, 10, 2.3, 1 + (i - 1) * 0.002, (i - 1) * 0.43))
    }
    const bell = beat % 2 === 0 && phrase[beat / 2]
    if (bell) {
      this.tone(time, hz(bell), 0.027, 2.4, 0.03, 'sine', true, -0.17)
      this.tone(time + 0.49, hz(bell) * 0.998, 0.011, 2.8, 0.09, 'sine', true, 0.47)
    }
    if (this.danger > 0.05) {
      pad(root, this.danger * 0.085, 0, 0.42, 0.025)
      if (this.danger > 0.55) pad(root + 12, this.danger * 0.043, BEAT / 2, 0.23, 0.014)
    }
    this.beat++
    this.nextBeat += BEAT
  }

  voice(source, output, time, amp, length, attack, music) {
    const env = this.ctx.createGain()
    env.gain.setValueAtTime(0, time)
    env.gain.linearRampToValueAtTime(amp, time + attack)
    if (music && length > 5) env.gain.linearRampToValueAtTime(amp * 0.45, time + length * 0.6)
    env.gain.exponentialRampToValueAtTime(0.00005, time + length)
    output.connect(env)
    env.connect(music ? this.bed : this.master)
    source.music = music
    this.voices.add(source)
    source.onended = () => this.voices.delete(source)
    source.start(time)
    source.stop(time + length)
  }

  tone(time, freq, amp, length, attack, wave, music = false, pan = 0, end = freq) {
    const osc = this.ctx.createOscillator()
    if (typeof wave === 'string') osc.type = wave
    else osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(freq, time)
    if (freq !== end) osc.frequency.exponentialRampToValueAtTime(end, time + length)
    let output = osc
    if (pan && this.ctx.createStereoPanner) {
      output = osc.connect(this.ctx.createStereoPanner())
      output.pan.value = pan
    }
    this.voice(osc, output, time, amp, length, attack, music)
  }

  noise(time, freq, amp, length) {
    const hiss = this.ctx.createBufferSource()
    hiss.buffer = this.static
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    hiss.connect(filter)
    this.voice(hiss, filter, time, amp, length, 0.002, false)
  }

  cue(name) {
    if (!this.enabled || !this.ctx || this.ctx.state === 'closed') return
    const t = this.ctx.currentTime + 0.004
    // Throttle repeated drag sounds and simultaneous alerts from several flights.
    this.last ??= new Map()
    if (t - this.last.get(name) < (name === 'warning' ? 1.2 : 0.055)) return
    this.last.set(name, t)
    // Keep the pitched information and all warnings. Replace part of the
    // synthesized switch and squelch noise only when a take actually starts.
    const radioClick = name === 'click' && t - this.last.get('radio') < .42
    const quiet = this.speech && ['click', 'select', 'radio', 'clear', 'route'].includes(name)
    const layer = this.foley?.play(name, quiet ? .32 : radioClick ? .42 : this.danger > .55 ? .65 : 1)
    // Keep alert tones at full level. Only desk actions recede under dialogue.
    const trim = quiet ? 0.42 : 1
    const noise = (at, hz, gain, duration) => this.noise(at, hz, gain * trim, duration)
    const ping = (freq, amp, length, delay = 0, end = freq, wave = 'sine') =>
      this.tone(t + delay, freq, amp * trim, length, 0.006, wave, false, 0, end)
    const chord = (notes, spacing, length) =>
      notes.forEach((note, i) => {
        this.tone(t + i * spacing, hz(note), 0.088 / (1 + i * 0.25), length, 0.017, this.tape)
      })
    switch (name) {
      case 'click':
        noise(t, 2800, layer ? 0.075 : 0.17, 0.033)
        ping(370, 0.095, 0.068, 0, 140, 'triangle')
        noise(t + 0.042, 1250, 0.1, 0.045)
        break
      case 'select':
        noise(t, 1950, layer ? 0.055 : 0.11, 0.035)
        ping(880, 0.058, 0.18, 0, 900)
        break
      case 'route':
        ping(587, 0.062, 0.155)
        ping(880, 0.048, 0.22, 0.063)
        break
      case 'clear':
        ping(493, 0.07, 0.21, 0, 246, 'triangle')
        break
      case 'arrival':
        chord([50, 62, 69, 76], 0.09, 1.5)
        break
      case 'warning':
        ping(1270, 0.052, 0.073, 0, 990, 'triangle')
        ping(780, 0.1, 0.17, 0.025, 750, 'triangle')
        ping(780, 0.085, 0.16, 0.203, 750, 'triangle')
        break
      case 'lost':
        ping(196, 0.11, 1.25, 0, 65, this.tape)
        noise(t + 0.17, 900, 0.14, 0.4)
        break
      case 'radio':
        noise(t, 1950, layer ? 0.065 : 0.15, 0.175)
        noise(t + 0.047, 860, layer ? 0.07 : 0.12, 0.26)
        ping(1190, 0.025, 0.1, 0.025, 880)
        break
      case 'spawn':
        ping(659, 0.065, 0.49)
        ping(659, 0.028, 0.49, 0.21)
        break
      case 'start':
        noise(t, 850, 0.17, 0.32)
        ping(55, 0.11, 1.2, 0, 146, this.tape)
        chord([57, 62, 64], 0.14, 1.4)
        break
      case 'win':
        chord([38, 50, 57, 62, 69, 76, 78, 81], 0.14, 3.4)
        break
      case 'fail':
        chord([50, 53, 52, 45, 38], 0.24, 2.8)
        noise(t + 0.95, 1000, 0.12, 0.35)
        break
      case 'focus':
        ping(440, 0.07, 0.72, 0, 110)
        ping(442, 0.05, 0.93, 0.08, 110)
        break
    }
  }
}
