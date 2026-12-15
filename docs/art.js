const paths = {
  play: '<path fill="currentColor" stroke="none" d="M4 2v20L22 12Z"/>',
  pause: '<path fill="currentColor" stroke="none" d="M5 3h5v18H5zm9 0h5v18h-5z"/>',
  arrow: '<path d="M3 12h18m-8-8 8 8-8 8"/>',
  back: '<path d="M21 5v14l-9-7zm-10 0v14l-9-7z" fill="currentColor" stroke="none"/>',
  fast: '<path d="M3 5v14l9-7zm10 0v14l9-7z" fill="currentColor" stroke="none"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  manual: '<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/>',
  speaker: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  expand: '<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
  shrink: '<path d="M10 4v6H4m16 0h-6V4M4 14h6v6m4 0v-6h6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.01"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  medal:
    '<path fill="currentColor" stroke="none" d="M12 1l3.1 7.2 7.9.7-6 5.2 1.9 7.7-6.9-4-6.9 4L7 14.1 1 8.9l7.9-.7Z"/>',
  headset:
    '<path d="M3 16v-5a9 9 0 1 1 18 0v6a4 4 0 0 1-4 4h-4"/><rect x="3" y="11" width="4" height="7" rx="1.5"/><rect x="17" y="11" width="4" height="7" rx="1.5"/>',
}
export function icon(id) {
  if (id === 'star')
    return `<svg aria-hidden="true" viewBox="0 0 76 40" fill="currentColor">
    <path d="M0 6h25l-3 6H5zm6 9h16l2 6H11zm7 9h12l5 6H18zM76 6H51l3 6h17zm-6 9H54l-2 6h13zm-7 9H51l-5 6h12Z"/>
    <path fill-rule="evenodd" d="m38 1 5.3 12H56l-10 9 3.5 13L38 28l-11.5 7L30 22l-10-9h12.7ZM38 15a4.2 4.2 0 1 0 .1 0Z"/>
  </svg>`
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85">${paths[id]}</svg>`
}

export const reduce = matchMedia('(prefers-reduced-motion: reduce)')
export function decorate() {
  document.querySelectorAll('[data-icon]').forEach((i) => {
    i.innerHTML = icon(i.dataset.icon)
  })
  document.querySelectorAll('.wave').forEach((w) => {
    w.innerHTML = [3, 6, 11, 4, 14, 19, 8, 13, 6, 10, 18, 8, 11, 5, 3]
      .map((v, i) => `<i style="height:${v}px;animation-delay:-${i * 0.3}s"></i>`)
      .join('')
  })
}

const drops = Array.from({ length: 260 }, () => [Math.random(), Math.random(), Math.random()])
export function rain(canvas, t) {
  if (reduce.matches) return
  const { offsetWidth: w, offsetHeight: h } = canvas
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const c = canvas.getContext('2d')
  c.clearRect(0, 0, w, h)
  c.strokeStyle = '#c8fbff'
  c.lineWidth = 1
  for (const [u, v, d] of drops) {
    const y = ((v + t * (0.4 + d * 0.7)) % 1) * h,
      x = (u * w - y * 0.36 + w) % w
    if (y > h * 0.53 || x < w * 0.36 || x > w * 0.85) continue
    c.globalAlpha = d * 0.24 * (1 - y / (h * 0.55))
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x - d * 10, y + d * 28)
    c.stroke()
  }
}
