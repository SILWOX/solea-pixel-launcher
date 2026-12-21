/**
 * Accueil — rotation mockup launcher (2 vues) + copy hub + étiquettes flottantes.
 * Intervalle 10s ; synchro i18n via SoleaI18n / SoleaHubTilt.
 */
;(function () {
  const INTERVAL_MS = 10000
  const FADE_MS = 700

  const SLIDES = [
    {
      img: 'assets/hub-launcher-home.jpg?v=accueil2',
      altKey: 'hub.slide0.imgAlt',
      h1a: 'hub.slide0.h1a',
      h1b: 'hub.slide0.h1b',
      lead: 'hub.slide0.lead',
      poolMode: 'collab',
    },
    {
      img: 'assets/hub-launcher-portal.jpg?v=accueil2',
      altKey: 'hub.slide1.imgAlt',
      h1a: 'hub.slide1.h1a',
      h1b: 'hub.slide1.h1b',
      lead: 'hub.slide1.lead',
      poolMode: 'collab',
    },
  ]

  function t(key) {
    return window.SoleaI18n?.t?.(key) ?? key
  }

  function applyMarkdownBold(el, text) {
    if (/\*\*.+\*\*/.test(text)) {
      el.innerHTML = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    } else {
      el.textContent = text
    }
  }

  function applyCopy(slide) {
    const h1a = document.querySelector('.hub__title-line')
    const h1b = document.querySelector('.hub__title-accent')
    const lead = document.querySelector('.hub__lead')
    if (h1a) h1a.textContent = t(slide.h1a)
    if (h1b) h1b.textContent = t(slide.h1b)
    if (lead) applyMarkdownBold(lead, t(slide.lead))
  }

  function setActiveImg(imgs, index) {
    imgs.forEach((img, i) => {
      const on = i === index
      img.classList.toggle('is-active', on)
      img.setAttribute('aria-hidden', on ? 'false' : 'true')
    })
  }

  function goTo(state, index) {
    const slide = SLIDES[index]
    if (!slide) return
    state.index = index
    state.lastSwitch = Date.now()
    setActiveImg(state.imgs, index)
    const active = state.imgs[index]
    if (active) active.alt = t(slide.altKey)
    applyCopy(slide)
    window.SoleaHubTilt?.refresh?.({ poolMode: slide.poolMode })
  }

  function tick(state) {
    if (document.visibilityState === 'hidden') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (Date.now() - state.lastSwitch < INTERVAL_MS) return
    goTo(state, (state.index + 1) % SLIDES.length)
  }

  function init() {
    const mockup = document.querySelector('.tilt-mockup')
    if (!mockup) return

    let imgs = [...mockup.querySelectorAll('.tilt-mockup__img')]
    if (imgs.length === 1) {
      const first = imgs[0]
      first.classList.add('tilt-mockup__img--a', 'is-active')
      first.dataset.slide = '0'
      const second = document.createElement('img')
      second.className = 'tilt-mockup__img tilt-mockup__img--b'
      second.dataset.slide = '1'
      second.src = SLIDES[1].img
      second.width = first.width || 1024
      second.height = first.height || 575
      second.alt = ''
      second.decoding = 'async'
      second.setAttribute('aria-hidden', 'true')
      mockup.appendChild(second)
      imgs = [first, second]
    }

    if (imgs[0] && !imgs[0].getAttribute('src')?.includes('hub-launcher')) {
      imgs[0].src = SLIDES[0].img
    }
    if (imgs[1]) imgs[1].src = SLIDES[1].img

    mockup.classList.add('tilt-mockup--rotate')

    const state = { index: 0, imgs, lastSwitch: Date.now(), timer: 0 }

    goTo(state, 0)

    window.clearInterval(state.timer)
    state.timer = window.setInterval(() => tick(state), 500)

    window.addEventListener('solea-lang-change', () => {
      goTo(state, state.index)
    })

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') state.lastSwitch = Date.now()
    })

    document.documentElement.style.setProperty('--hub-showcase-fade-ms', `${FADE_MS}ms`)

    window.SoleaHubShowcase = {
      goTo: (i) => goTo(state, i % SLIDES.length),
      next: () => goTo(state, (state.index + 1) % SLIDES.length),
      getIndex: () => state.index,
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
