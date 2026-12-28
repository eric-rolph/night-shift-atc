// One local mono recording. Each row marks four consecutive versions in seconds.
const cues = {
  contact: [0.0, 1.814, 3.756, 5.293, 7.236],
  departure: [7.236, 8.73, 10.032, 11.526, 13.49],
  roger: [13.49, 14.664, 15.966, 17.013, 18.102],
  readback: [18.102, 19.489, 20.578, 21.603, 22.905],
  final: [22.905, 24.805, 26.555, 28.199, 30.504],
  handoff: [30.504, 31.87, 33.642, 35.072, 37.014],
  hold: [37.014, 38.423, 39.896, 41.049, 42.415],
  landed: [42.415, 43.995, 45.233, 46.791, 48.221],
  goodbye: [48.221, 49.588, 50.996, 52.341, 53.9],
  missed: [53.9, 55.095, 56.44, 58.084, 60.005],
  traffic: [60.005, 61.584, 63.057, 64.338, 65.854],
  fuel: [65.854, 67.305, 69.205, 70.72, 72.492],
  weather: [72.492, 73.837, 75.097, 76.42, 77.914],
}

// Each callsign maps to the pilot index and the bounds of their check-in.
const pilots = {
  OA17: [1, 77.914, 80.518],
  FN02: [0, 80.518, 82.076],
  MB46: [2, 82.076, 84.018],
  GW03: [3, 84.018, 86.195],
  PM11: [0, 86.195, 88.031],
  HW31: [2, 88.031, 89.611],
  PM14: [3, 89.611, 92.214],
  FN08: [1, 92.214, 93.708],
  PM20: [2, 93.708, 95.395],
  OA41: [3, 95.395, 97.721],
  PM23: [2, 97.721, 99.663],
  GW64: [1, 99.663, 101.691],
  OA18: [0, 101.691, 103.697],
  HW06: [2, 103.697, 105.383],
  HW14: [0, 105.383, 107.219],
  FN51: [2, 107.219, 108.82],
  PM17: [3, 108.82, 111.167],
  OA52: [1, 111.167, 113.109],
  MB08: [0, 113.109, 114.646],
  GW28: [2, 114.646, 116.311],
  HW09: [3, 116.311, 118.126],
  MB03: [0, 118.126, 119.641],
  FN22: [3, 119.641, 121.775],
  HW27: [2, 121.775, 123.483],
  PM04: [0, 123.483, 125.575],
  GW18: [1, 125.575, 127.346],
  MB16: [2, 127.346, 129.203],
  OA23: [3, 129.203, 131.465],
  FN19: [0, 131.465, 133.28],
  GW61: [3, 133.28, 135.478],
  MB50: [2, 135.478, 137.121],
  HW33: [1, 137.121, 138.893],
  OA10: [0, 138.893, 140.601],
  PM21: [2, 140.601, 142.458],
  GW13: [3, 142.458, 144.485],
  FN29: [1, 144.485, 146.171],
  HW15: [0, 146.171, 147.815],
  MB42: [2, 147.815, 149.629],
  PM31: [3, 149.629, 152.041],
  MB91: [1, 152.041, 154.047],
  GW44: [0, 154.047, 156.139],
  OA71: [3, 156.139, 158.465],
  PM12: [2, 158.465, 160.108],
  HW47: [1, 160.108, 161.965],
  FN37: [0, 161.965, 163.865],
  GW12: [3, 163.865, 166.02],
  MB07: [2, 166.02, 167.835],
}
const fieldClosed = [167.835, 169.692]
const trafficAdvisory = [169.692, 171.421]

function interval(id, phrase) {
  if (phrase === 'traffic' && (id === 'Center' || id === 'Tower')) return trafficAdvisory
  if (phrase === 'weather' && /^(BOS|BGR|JFK|YHZ|Tower)$/.test(id)) return fieldClosed
  const pilot = Object.hasOwn(pilots, id) ? pilots[id] : null
  if (pilot && (phrase === 'contact' || phrase === 'departure')) return pilot.slice(1)
  const voice = pilot ? pilot[0] : [...id].reduce((n, c) => (n + c.charCodeAt(0)) % 4, 0)
  return cues[phrase].slice(voice, voice + 2)
}

export class RadioVoice {
  alternate = new Set()
  alerts = []
  retryAt = 0

  constructor(mix) {
    this.mix = mix
  }

  // Called only from a player gesture with spoken radio enabled. No request
  // or audio device is opened by importing this module.
  unlock() {
    if (this.failed || performance.now() < this.retryAt) return
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) return
        try {
          this.ctx = new Audio({ sampleRate: 24000 })
        } catch {
          this.ctx = new Audio()
        }
      }
      if (!this.buffer && !this.loading) this.load()
      if (this.ctx.state !== 'running')
        this.ctx
          .resume()
          .then(() => this.playNext())
          .catch(() => this.stop())
    } catch {
      this.failed = true
    }
  }

  async load() {
    this.loading = true
    try {
      const response = await fetch(new URL('./voices/radio.mp3', import.meta.url))
      if (!response.ok) throw new Error('Radio recording unavailable')
      this.buffer = await this.ctx.decodeAudioData(await response.arrayBuffer())
      this.playNext()
    } catch {
      // Text calls and ordinary game audio remain available if the clip is absent.
      this.retryAt = performance.now() + 10000
      this.stop()
    } finally {
      this.loading = false
    }
  }

  speak(id, phrase) {
    if (!this.ctx || this.failed || (!this.buffer && !this.loading) || !Object.hasOwn(cues, phrase) || document.hidden) return
    id = String(id)
    if (this.playing?.id === id && this.playing.phrase === phrase) return
    const now = performance.now()
    const urgent = ['missed', 'traffic', 'weather', 'fuel'].includes(phrase)
    // Allow two urgent calls to wait behind one on air. Bound the age of
    // the backlog even if decoding or the audio clock stalls.
    this.alerts = this.alerts.filter((call) => call.until > now)
    if (urgent) {
      if (this.playing && !this.playing.urgent) this.stop()
      this.pending = null
      if (this.alerts.some((call) => call.id === id && call.phrase === phrase)) return
      if (this.alerts.length >= 2) return
      this.alerts.push({ id, phrase, urgent, until: now + 4200 })
    } else {
      if (this.alerts.length) return
      if (phrase === 'roger' && this.pending?.until > now && this.pending.phrase !== 'roger') return
      this.pending = { id, phrase, urgent, until: now + (phrase === 'roger' ? 1400 : 2600) }
    }
    this.playNext()
  }

  playNext() {
    if (this.playing || !this.buffer || this.ctx.state !== 'running') return
    if (document.hidden) return this.stop()
    const now = performance.now()
    while (this.alerts.length && this.alerts[0].until <= now) this.alerts.shift()
    const call = this.alerts.shift() ?? this.pending
    this.pending = null
    if (!call || now >= call.until) return
    let { id, phrase } = call
    if (phrase === 'roger') {
      if (this.alternate.delete(id)) phrase = 'readback'
      else this.alternate.add(id)
    }
    const [start, end] = interval(id, phrase)
    const source = this.ctx.createBufferSource()
    const level = this.ctx.createGain()
    level.gain.value = 0.66
    source.buffer = this.buffer
    source.connect(level)
    level.connect(this.ctx.destination)
    this.playing = { ...call, source, level }
    source.onended = () => {
      if (this.playing?.source !== source) return
      this.playing = null
      this.playNext()
      if (!this.playing) this.mix?.setSpeech(false)
    }
    // A short lead lets the music recede before the first consonant.
    source.start(this.ctx.currentTime + 0.025, start, end - start)
    this.mix?.setSpeech(true)
  }

  stop() {
    this.alerts.length = 0
    this.pending = null
    if (!this.playing) return
    const { source, level } = this.playing
    this.playing = null
    this.mix?.setSpeech(false)
    source.onended = null
    const now = this.ctx.currentTime
    level.gain.setTargetAtTime(0, now, 0.003)
    source.stop(now + 0.015)
  }
}
