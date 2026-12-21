/**
 * Découvrir — 2 lignes auto-défilantes (sens opposés), pause au survol.
 * Défilement via transform (stable) + re-mesure après images.
 */
;(function () {
  const ORG_SLUG = 'soleapixel'
  const API_PROJECTS = `https://api.modrinth.com/v3/organization/${ORG_SLUG}/projects`
  const TYPE_PATH = {
    mod: 'mod',
    modpack: 'modpack',
    resourcepack: 'resourcepack',
    shader: 'shader',
    plugin: 'plugin',
    datapack: 'datapack',
  }

  const AUTO_PX_PER_SEC = 36
  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function esc(s) {
    if (s == null) return ''
    const d = document.createElement('div')
    d.textContent = String(s)
    return d.innerHTML
  }

  function t(key, vars) {
    const fn = window.SoleaI18n && window.SoleaI18n.t
    let s = fn ? fn(key) : key
    if (vars && typeof s === 'string') {
      Object.keys(vars).forEach((k) => {
        s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]))
      })
    }
    return s
  }

  function nf(n) {
    const lang = window.SoleaI18n && window.SoleaI18n.getLang ? window.SoleaI18n.getLang() : 'en'
    try {
      return new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', {
        maximumFractionDigits: 0,
      }).format(n)
    } catch {
      return String(n)
    }
  }

  function primaryType(p) {
    const types = p.project_types
    if (Array.isArray(types) && types.length) return types[0]
    return 'other'
  }

  function coverImage(p) {
    const gal = p.gallery
    if (Array.isArray(gal) && gal.length) {
      const feat = gal.find((g) => g.featured)
      const pick = feat || gal[0]
      if (pick && pick.url) return pick.url
    }
    return p.icon_url || ''
  }

  function projectPageUrl(slug, primary) {
    const seg = TYPE_PATH[primary]
    if (seg) return `https://modrinth.com/${seg}/${encodeURIComponent(slug)}`
    return `https://modrinth.com/project/${encodeURIComponent(slug)}`
  }

  function typeLabel(pt) {
    if (pt === 'modpack') return t('discover.typeModpack')
    if (pt === 'mod') return t('discover.typeMod')
    return String(pt)
  }

  function cardHtml(p) {
    const pt = primaryType(p)
    const url = projectPageUrl(p.slug, pt)
    const img = coverImage(p)
    const media = img
      ? `<img class="disc-card__img" src="${esc(img)}" alt="" loading="lazy" decoding="async" />`
      : `<div class="disc-card__img disc-card__img--empty" aria-hidden="true"></div>`
    const dl = Number(p.downloads || 0)
    return `<article class="disc-card" data-type="${esc(pt)}">
  <a class="disc-card__link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
    <span class="disc-card__media">${media}</span>
    <span class="disc-card__body">
      <span class="disc-card__eyebrow" data-disc-type="${esc(pt)}">${esc(typeLabel(pt))}</span>
      <span class="disc-card__title">${esc(p.name || '')}</span>
      <span class="disc-card__sum">${esc(p.summary || '')}</span>
      <span class="disc-card__meta" data-disc-dl="${dl}">${esc(t('discover.statsDl', { n: nf(dl) }))}</span>
    </span>
  </a>
</article>`
  }

  function setStatus(msg, isError) {
    const el = document.querySelector('[data-disc-status]')
    if (!el) return
    el.hidden = !msg
    el.textContent = msg || ''
    el.classList.toggle('is-error', !!isError)
  }

  function byDownloads(a, b) {
    return (b.downloads || 0) - (a.downloads || 0)
  }

  function waitImages(root) {
    const imgs = [...root.querySelectorAll('img')]
    if (!imgs.length) return Promise.resolve()
    return Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) return resolve()
            img.addEventListener('load', resolve, { once: true })
            img.addEventListener('error', resolve, { once: true })
          })
      )
    )
  }

  /**
   * @param {HTMLElement} rail
   * @param {HTMLElement} track
   * @param {object[]} projects
   * @param {'left' | 'right'} dir
   */
  function mountRow(rail, track, projects, dir) {
    if (!rail || !track || !projects.length) return null

    const list = projects.length < 3 ? projects.concat(projects) : projects
    const html = list.map(cardHtml).join('')
    track.innerHTML = `<div class="disc-strip" data-disc-strip>${html}${html}</div>`
    const strip = track.querySelector('[data-disc-strip]')
    if (!strip) return null

    track.classList.add('disc-track--marquee')
    rail.classList.add('disc-rail--marquee')

    const state = {
      paused: false,
      dragging: false,
      inView: true,
      half: 0,
      x: 0,
      dir,
      track,
      rail,
      strip,
    }

    const apply = () => {
      strip.style.transform = `translate3d(${state.x}px,0,0)`
    }

    const normalize = () => {
      if (state.half <= 0) return
      /* Boucle sans saut : x reste dans [-half, 0] */
      while (state.x <= -state.half) state.x += state.half
      while (state.x > 0) state.x -= state.half
    }

    const measure = () => {
      /* strip = série A + série A → une boucle = half */
      const total = strip.scrollWidth
      state.half = total > 0 ? total / 2 : 0
      normalize()
      apply()
    }

    const tick = (_now, dt) => {
      if (state.paused || state.dragging || !state.inView || prefersReduced || state.half <= 0) return
      const delta = (AUTO_PX_PER_SEC * dt) / 1000
      state.x += dir === 'left' ? -delta : delta
      normalize()
      apply()
    }

    const pause = () => {
      state.paused = true
      rail.classList.add('is-paused')
    }
    const resume = () => {
      if (state.dragging) return
      state.paused = false
      rail.classList.remove('is-paused')
    }

    rail.addEventListener('pointerenter', pause)
    rail.addEventListener('pointerleave', resume)
    rail.addEventListener('focusin', pause)
    rail.addEventListener('focusout', (e) => {
      if (!rail.contains(e.relatedTarget)) resume()
    })

    if (typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver(
        (entries) => {
          state.inView = entries.some((e) => e.isIntersecting)
        },
        { threshold: 0.08 }
      )
      io.observe(rail)
    }

    /* Clic court = ouvrir le projet ; maintien + glisser = défiler sans ouvrir */
    const DRAG_THRESHOLD = 8
    let drag = null
    let suppressClick = false

    track.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return
      if (e.target.closest('button')) return
      pause()
      drag = {
        x: e.clientX,
        origin: state.x,
        pid: e.pointerId,
        moved: false,
      }
      suppressClick = false
    })

    track.addEventListener('selectstart', (e) => {
      e.preventDefault()
    })
    track.addEventListener('dragstart', (e) => {
      e.preventDefault()
    })

    track.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.pid) return
      const fitScale =
        window.SoleaSiteFit && typeof window.SoleaSiteFit.scale === 'function' ? window.SoleaSiteFit.scale() : 1
      const dx = (e.clientX - drag.x) / (fitScale || 1)
      if (!drag.moved && Math.abs(e.clientX - drag.x) < DRAG_THRESHOLD) return
      if (!drag.moved) {
        drag.moved = true
        suppressClick = true
        state.dragging = true
        track.classList.add('is-dragging')
        try {
          track.setPointerCapture(e.pointerId)
        } catch {
          /* ignore */
        }
        try {
          window.getSelection && window.getSelection().removeAllRanges()
        } catch {
          /* ignore */
        }
      }
      e.preventDefault()
      state.x = drag.origin + dx
      normalize()
      apply()
    })

    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.pid) return
      const wasDrag = drag.moved
      drag = null
      state.dragging = false
      track.classList.remove('is-dragging')
      try {
        track.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      if (!wasDrag) {
        /* clic simple : laisser le lien s’ouvrir ; reprendre l’auto-scroll après */
        if (rail.matches(':hover')) {
          /* reste en pause tant que le curseur est sur la ligne */
        } else {
          resume()
        }
        return
      }
      /* après un drag, bloquer le click synthétique du navigateur */
      suppressClick = true
      setTimeout(() => {
        suppressClick = false
      }, 80)
      if (!rail.matches(':hover')) resume()
    }

    track.addEventListener('pointerup', endDrag)
    track.addEventListener('pointercancel', endDrag)

    track.addEventListener(
      'click',
      (e) => {
        if (!suppressClick) return
        const a = e.target.closest('a')
        if (!a) return
        e.preventDefault()
        e.stopPropagation()
      },
      true
    )

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => measure())
      ro.observe(strip)
      ro.observe(rail)
    }
    window.addEventListener('resize', measure)

    waitImages(strip).then(() => {
      measure()
      /* start right-row mid-cycle so both move immediately */
      if (dir === 'right' && state.half > 0) {
        state.x = -state.half * 0.5
        apply()
      }
    })
    measure()
    requestAnimationFrame(measure)
    setTimeout(measure, 400)

    const nudge = (px) => {
      pause()
      state.x += px
      normalize()
      apply()
    }

    return {
      state,
      tick,
      pause,
      resume,
      measure,
      nudge,
      stepPx: () => Math.max(280, Math.round(rail.clientWidth * 0.68)),
    }
  }

  async function boot() {
    const stage = document.querySelector('[data-disc-stage]')
    const railL = document.querySelector('[data-disc-rail="left"]')
    const railR = document.querySelector('[data-disc-rail="right"]')
    const trackL = document.querySelector('[data-disc-track="row-left"]')
    const trackR = document.querySelector('[data-disc-track="row-right"]')
    if (!stage || !railL || !railR || !trackL || !trackR) return

    setStatus(t('discover.loading'), false)
    try {
      const res = await fetch(API_PROJECTS, {
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const projects = await res.json()
      const list = Array.isArray(projects) ? projects : []
      const packs = list.filter((p) => primaryType(p) === 'modpack').sort(byDownloads)
      const mods = list.filter((p) => primaryType(p) === 'mod').sort(byDownloads)
      const more = list
        .filter((p) => {
          const pt = primaryType(p)
          return pt !== 'modpack' && pt !== 'mod'
        })
        .sort(byDownloads)

      const top = packs.length ? packs : list.slice().sort(byDownloads)
      const bottom = mods.length
        ? mods.concat(more)
        : more.length
          ? more
          : list.slice().sort(byDownloads).reverse()

      if (!top.length && !bottom.length) {
        trackL.innerHTML = `<p class="disc-empty">${esc(t('discover.empty'))}</p>`
        setStatus('', false)
        return
      }

      const rowL = mountRow(railL, trackL, top.length ? top : bottom, 'left')
      const rowR = mountRow(railR, trackR, bottom.length ? bottom : top, 'right')
      const rows = [rowL, rowR].filter(Boolean)

      const prev = stage.querySelector('[data-disc-prev]')
      const next = stage.querySelector('[data-disc-next]')
      prev?.addEventListener('click', () => {
        rows.forEach((r) => r.nudge(r.stepPx()))
      })
      next?.addEventListener('click', () => {
        rows.forEach((r) => r.nudge(-r.stepPx()))
      })

      if (!prefersReduced && rows.length) {
        let last = 0
        const loop = (now) => {
          if (!last) last = now
          const dt = Math.min(40, Math.max(0, now - last))
          last = now
          rows.forEach((r) => r.tick(now, dt))
          requestAnimationFrame(loop)
        }
        requestAnimationFrame(loop)
      }

      setStatus('', false)
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      setStatus(t('discover.error', { detail }), true)
    }
  }

  function start() {
    const isStandalone = document.documentElement.classList.contains('disc-page')
    if (isStandalone && window.SoleaI18n && typeof window.SoleaI18n.init === 'function') {
      window.SoleaI18n.init()
    }
    boot()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start)
  } else {
    start()
  }

  window.addEventListener('solea-lang-change', () => {
    document.querySelectorAll('[data-disc-track]').forEach((track) => {
      track.querySelectorAll('[data-disc-type]').forEach((el) => {
        el.textContent = typeLabel(el.getAttribute('data-disc-type'))
      })
      track.querySelectorAll('[data-disc-dl]').forEach((el) => {
        const n = Number(el.getAttribute('data-disc-dl') || '0')
        el.textContent = t('discover.statsDl', { n: nf(n) })
      })
    })
  })
})()
