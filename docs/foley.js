// Short stereo effects from the original Signal Arcade sessions. Times are
// seconds in the decoded recording. Each cue has gain, retrigger gap and takes.
const cuts = {
  "click": [0.114,0.085,[[0.07,0.087],[0.227,0.086896],[0.383896,0.087],[0.540896,0.087]]],
  "select": [0.084,0.085,[[0.697896,0.18],[0.947896,0.142417],[1.160313,0.138104]]],
  "radio": [0.145,0.23,[[1.368417,0.389542],[1.827958,0.144854],[2.042813,0.391646]]],
  "clear": [0.084,0.085,[[2.504458,0.21],[2.784458,0.189917],[3.044375,0.21]]],
  "start": [0.135,0.3,[[3.324375,0.142458],[3.536833,0.222979],[3.829813,0.141313]]]
}

export class Foley {
  constructor(ctx, output) {
    this.ctx = ctx
    this.output = output
    this.active = new Set()
    this.turn = new Map()
    this.last = new Map()
    this.ready = this.load()
  }

  async load() {
    if (!this.ctx.decodeAudioData) return false
    try {
      const res = await fetch(new URL('./foley-b3b728879d.mp3', import.meta.url))
      if (!res.ok) return false
      const buffer = await this.ctx.decodeAudioData(await res.arrayBuffer())
      if (buffer.numberOfChannels !== 2 || buffer.duration < 4.0091) return false
      this.buffer = buffer
      return true
    } catch {
      // Recorded detail is optional. Keep the game's original sound intact.
      return false
    }
  }

  play(id, amount = 1, pan = 0, rate = 1) {
    const ctx = this.ctx
    if (!this.buffer || ctx.state !== 'running' || this.active.size >= 6 ||
        !(amount > 0) || !Object.hasOwn(cuts, id)) return false
    const [level, gap, takes] = cuts[id]
    const now = ctx.currentTime
    if (now - this.last.get(id) < gap) return false

    // Never feed audio choices back into the game's random stream.
    const index = this.turn.get(id) || 0
    const [start, length] = takes[index]
    let src, gain, position
    const release = () => {
      this.active.delete(src)
      src?.disconnect()
      gain?.disconnect()
      position?.disconnect()
    }
    try {
      src = ctx.createBufferSource()
      src.buffer = this.buffer
      src.playbackRate.value = Math.max(0.72, Math.min(1.35, rate))
      gain = ctx.createGain()
      gain.gain.value = level * Math.min(amount, 1.5)
      src.connect(gain)
      if (pan && ctx.createStereoPanner) {
        position = ctx.createStereoPanner()
        position.pan.value = Math.max(-1, Math.min(1, pan))
        gain.connect(position)
      }
      ;(position || gain).connect(this.output)
      src.onended = release
      this.active.add(src)
      src.start(now, start, length)
      this.turn.set(id, (index + 1) % takes.length)
      this.last.set(id, now)
      return true
    } catch {
      release()
      return false
    }
  }

  stop() {
    for (const src of this.active) {
      try { src.stop() } catch {}
      src.onended?.()
    }
    this.last.clear()
  }
}
