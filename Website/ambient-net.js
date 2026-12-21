/**
 * Fond : points discrets + traits quand la souris est proche.
 */
;(function () {
  const canvas = document.getElementById('solea-ambient-net')
  if (!canvas || !canvas.getContext) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (window.matchMedia('(pointer: coarse)').matches) {
    /* tactile : points fixes sans interaction souris */
  }

  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return

  const COLORS = [
    { r: 255, g: 213, b: 74 }, // gold
    { r: 180, g: 140, b: 255 }, // violet
    { r: 255, g: 110, b: 110 }, // soft red
    { r: 200, g: 220, b: 255 }, // cool white-blue
  ]

  let w = 0
  let h = 0
  let dpr = 1
  let raf = 0
  /** @type {{ x: number; y: number; vx: number; vy: number; r: number; c: typeof COLORS[0]; pulse: number }[]} */
  let dots = []
  const mouse = { x: -9999, y: -9999, active: false }

  const LINK_DIST = 130
  const MOUSE_DIST = 160

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = window.SoleaSiteFit && window.SoleaSiteFit.viewWidth ? window.SoleaSiteFit.viewWidth() : window.innerWidth
    h = window.SoleaSiteFit && window.SoleaSiteFit.viewHeight ? window.SoleaSiteFit.viewHeight() : window.innerHeight
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    seed()
  }

  function seed() {
    const count = Math.round(Math.min(90, Math.max(36, (w * h) / 22000)))
    dots = []
    for (let i = 0; i < count; i++) {
      const c = COLORS[i % COLORS.length]
      dots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.18,
        r: 1 + Math.random() * 1.4,
        c,
        pulse: Math.random() * Math.PI * 2,
      })
    }
  }

  function dist(a, b) {
    const dx = a.x - b.x
    const dy = a.y - b.y
    return Math.sqrt(dx * dx + dy * dy)
  }

  function tick() {
    ctx.clearRect(0, 0, w, h)

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i]
      d.x += d.vx
      d.y += d.vy
      d.pulse += 0.012
      if (d.x < -20) d.x = w + 20
      if (d.x > w + 20) d.x = -20
      if (d.y < -20) d.y = h + 20
      if (d.y > h + 20) d.y = -20

      /* liens entre points proches */
      for (let j = i + 1; j < dots.length; j++) {
        const o = dots[j]
        const dd = dist(d, o)
        if (dd < LINK_DIST) {
          const a = (1 - dd / LINK_DIST) * 0.22
          ctx.beginPath()
          ctx.strokeStyle = `rgba(255,255,255,${a})`
          ctx.lineWidth = 1
          ctx.moveTo(d.x, d.y)
          ctx.lineTo(o.x, o.y)
          ctx.stroke()
        }
      }

      /* traits vers la souris */
      if (mouse.active) {
        const dm = dist(d, mouse)
        if (dm < MOUSE_DIST) {
          const a = (1 - dm / MOUSE_DIST) * 0.55
          ctx.beginPath()
          ctx.strokeStyle = `rgba(${d.c.r},${d.c.g},${d.c.b},${a})`
          ctx.lineWidth = 1.15
          ctx.moveTo(d.x, d.y)
          ctx.lineTo(mouse.x, mouse.y)
          ctx.stroke()
        }
      }

      const glow = 0.45 + Math.sin(d.pulse) * 0.15
      ctx.beginPath()
      ctx.fillStyle = `rgba(${d.c.r},${d.c.g},${d.c.b},${glow})`
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
      ctx.fill()
    }

    raf = requestAnimationFrame(tick)
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      const local =
        window.SoleaSiteFit && typeof window.SoleaSiteFit.toLocal === 'function'
          ? window.SoleaSiteFit.toLocal(e.clientX, e.clientY, canvas)
          : {
              x: e.clientX - canvas.getBoundingClientRect().left,
              y: e.clientY - canvas.getBoundingClientRect().top,
            }
      mouse.x = local.x
      mouse.y = local.y
      mouse.active = true
    },
    { passive: true }
  )
  window.addEventListener(
    'pointerleave',
    () => {
      mouse.active = false
    },
    { passive: true }
  )
  document.addEventListener(
    'mouseleave',
    () => {
      mouse.active = false
    },
    { passive: true }
  )

  window.addEventListener('resize', resize)
  resize()
  raf = requestAnimationFrame(tick)

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
    } else if (!raf) {
      raf = requestAnimationFrame(tick)
    }
  })
})()
