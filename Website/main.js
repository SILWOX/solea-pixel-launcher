/**
 * Solea Pixel — site vitrine (releases GitHub, scroll plein écran, machine à écrire).
 *
 * GitHub quirks:
 * - `/releases/latest` follows the “Latest” flag (not always highest semver).
 * - `/releases` list can lag and omit a just-published release while `/latest` already has it.
 * We merge both, then pick the best semver that actually ships Windows Setup / mac DMG.
 */
const CONFIG = {
  owner: 'SILWOX',
  repo: 'solea-pixel-launcher',
  get apiReleases() {
    return `https://api.github.com/repos/${this.owner}/${this.repo}/releases?per_page=30`
  },
  get apiLatestRelease() {
    return `https://api.github.com/repos/${this.owner}/${this.repo}/releases/latest`
  },
  get releasesLatestUrl() {
    return `https://github.com/${this.owner}/${this.repo}/releases/latest`
  },
  /** Fallback si l’API GitHub est indisponible (téléchargement direct, pas la page HTML). */
  fallback: {
    version: '26.5.3',
    winSetup:
      'https://github.com/SILWOX/solea-pixel-launcher/releases/download/v26.5.3/Solea-Pixel-Setup-26.5.3.exe',
    macDmg:
      'https://github.com/SILWOX/solea-pixel-launcher/releases/download/v26.5.0/Solea-Pixel-26.5.0-mac-arm64.dmg',
  },
}

let activeSectionId = 'hub'

const TYPEWRITER_WORDS = [
  'Launcher Official',
  'Mythic Trials',
  'Palamod Recreated',
  'Better Mc MOD',
  'SOLEA OPTIMISED',
  'More to discover',
  'SOLEA PIXEL STUDIO',
]

let cachedReleaseVersion = ''
let releaseFetchResolved = false

function pickWindowsSetupAsset(assets) {
  if (!assets?.length) return null
  const setup = assets.find(
    (a) =>
      /\.exe$/i.test(a.name) &&
      (/setup/i.test(a.name) || /Solea-Pixel-Setup/i.test(a.name)),
  )
  if (setup) return setup
  const anyExe = assets.find(
    (a) => /\.exe$/i.test(a.name) && !/\.blockmap$/i.test(a.name) && !/portable/i.test(a.name),
  )
  return anyExe ?? null
}

/** DMG macOS depuis la release GitHub (préfère arm64 Apple Silicon, puis x64). */
function pickMacDmgAsset(assets) {
  if (!assets?.length) return null
  const dmgs = assets.filter((a) => /\.dmg$/i.test(a.name) && !/\.blockmap$/i.test(a.name))
  if (!dmgs.length) return null
  return (
    dmgs.find((a) => /arm64/i.test(a.name)) ||
    dmgs.find((a) => /(\bx64\b|intel|amd64)/i.test(a.name)) ||
    dmgs.find((a) => /solea|pixel/i.test(a.name)) ||
    dmgs[0]
  )
}

function normalizeVersion(tag) {
  if (!tag) return ''
  return String(tag).replace(/^v/i, '')
}

function parseSemverParts(tag) {
  const v = normalizeVersion(tag)
  const m = v.match(/^(\d+)\.(\d+)(?:\.(\d+))?/)
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3] || 0)]
}

function compareSemverDesc(tagA, tagB) {
  const a = parseSemverParts(tagA)
  const b = parseSemverParts(tagB)
  if (!a && !b) return 0
  if (!a) return 1
  if (!b) return -1
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return b[i] - a[i]
  }
  return 0
}

function setDownloadAnchor(el, url, fileName) {
  if (!el || !url) return
  el.href = url
  el.setAttribute('download', fileName || '')
  el.rel = 'noopener noreferrer'
  // Ne jamais laisser target=_blank : on veut un téléchargement, pas un onglet GitHub.
  el.removeAttribute('target')
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const LIVE_NEWS_URL = '/.netlify/functions/news-feed'

let siteLiveNewsPayload = null

function tNews(key, vars) {
  return window.SoleaI18n ? window.SoleaI18n.t(key, vars) : key
}

function segmentsFromNewsPayload(data) {
  if (!data || typeof data !== 'object') return []
  if (Array.isArray(data.segments)) {
    return data.segments.map((x) => String(x)).filter((s) => s.trim().length > 0)
  }
  if (typeof data.content === 'string' && data.content.trim()) {
    return data.content
      .split(/\n___\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

function segmentToCardEl(segment) {
  const art = document.createElement('article')
  art.className = 'live-news-card'
  if (window.SoleaActuMarkup && typeof window.SoleaActuMarkup.renderSegmentCardHtml === 'function') {
    art.innerHTML = window.SoleaActuMarkup.renderSegmentCardHtml(segment)
    return art
  }
  const raw = String(segment).trim()
  const lines = raw.split('\n')
  let title = ''
  let bodyLines = lines
  if (lines[0] && /^##\s+/.test(lines[0])) {
    title = lines[0].replace(/^##\s+/, '').trim()
    bodyLines = lines.slice(1)
  }
  const body = bodyLines.join('\n').trim()
  if (title) {
    const h = document.createElement('h3')
    h.className = 'live-news-card__title'
    h.textContent = title
    art.appendChild(h)
  }
  const div = document.createElement('div')
  div.className = 'live-news-card__body'
  div.innerHTML = escapeHtml(body).replace(/\n/g, '<br />')
  art.appendChild(div)
  return art
}

function liveNewsSkeletonHtml() {
  const card = `<div class="live-news-skel" aria-hidden="true">
    <div class="live-news-skel__bar live-news-skel__bar--title"></div>
    <div class="live-news-skel__bar"></div>
    <div class="live-news-skel__bar"></div>
    <div class="live-news-skel__bar live-news-skel__bar--short"></div>
  </div>`
  return Array.from({ length: 6 }, () => card).join('')
}

function renderSiteLiveNews() {
  const grid = document.getElementById('site-live-news-grid')
  const status = document.getElementById('site-live-news-status')
  if (!grid) return

  grid.removeAttribute('aria-busy')
  grid.innerHTML = ''
  if (status) {
    status.hidden = true
    status.textContent = ''
  }

  const setStatus = (msg) => {
    if (!status) return
    status.hidden = false
    status.textContent = msg
  }

  if (!siteLiveNewsPayload) {
    setStatus(tNews('news.liveError'))
    return
  }

  if (siteLiveNewsPayload._error) {
    setStatus(tNews('news.liveError'))
    return
  }

  const segs = segmentsFromNewsPayload(siteLiveNewsPayload)
  if (segs.length === 0) {
    setStatus(tNews('news.liveEmpty'))
    return
  }

  const frag = document.createDocumentFragment()
  for (const s of segs) frag.appendChild(segmentToCardEl(s))
  grid.appendChild(frag)

  const when = siteLiveNewsPayload.updatedAt
  if (when && status) {
    const d = new Date(when)
    const locale = document.documentElement.lang === 'fr' ? 'fr-FR' : 'en-GB'
    const dateStr = Number.isNaN(d.getTime()) ? String(when) : d.toLocaleString(locale)
    status.hidden = false
    status.textContent = tNews('news.liveUpdated', { date: dateStr })
  }
}

async function fetchSiteLiveNews() {
  const grid = document.getElementById('site-live-news-grid')
  const status = document.getElementById('site-live-news-status')
  if (!grid) return

  grid.setAttribute('aria-busy', 'true')
  grid.innerHTML = liveNewsSkeletonHtml()
  if (status) {
    status.hidden = true
    status.textContent = ''
  }

  const url = `${LIVE_NEWS_URL}?_=${Date.now()}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) throw new Error(String(res.status))
    const data = await res.json()
    siteLiveNewsPayload = data
    renderSiteLiveNews()
  } catch {
    siteLiveNewsPayload = { _error: true }
    renderSiteLiveNews()
  }
}

function initSiteLiveNews() {
  if (!document.getElementById('site-live-news-grid')) return
  void fetchSiteLiveNews()
  window.addEventListener('solea-lang-change', () => renderSiteLiveNews())
}

function applyHubVersionLine() {
  const versionEl = document.getElementById('hub-version')
  if (!versionEl || !window.SoleaI18n) return
  const t = window.SoleaI18n.t
  if (!releaseFetchResolved) {
    versionEl.textContent = t('hub.versionLoading')
    versionEl.classList.add('hub__version--pending')
    return
  }
  versionEl.classList.remove('hub__version--pending', 'hub__version--slow')
  if (!cachedReleaseVersion) {
    versionEl.textContent = t('hub.versionFallback')
    return
  }
  const raw = t('hub.versionOk').replace(/\{v\}/g, escapeHtml(cachedReleaseVersion))
  versionEl.innerHTML = raw.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

function replaceLocationHash(hashNoPound) {
  try {
    const u = new URL(window.location.href)
    u.hash = hashNoPound ? `#${hashNoPound}` : ''
    history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`)
  } catch {
    history.replaceState(null, '', hashNoPound ? `#${hashNoPound}` : '')
  }
}

async function loadLatestRelease() {
  const btn = document.getElementById('btn-download-win')
  const btnMac = document.getElementById('btn-download-mac')
  const versionEl = document.getElementById('hub-version')
  const statVersion = document.getElementById('stat-version')
  const t = (k) => (window.SoleaI18n ? window.SoleaI18n.t(k) : k)

  releaseFetchResolved = false
  if (versionEl) {
    versionEl.classList.add('hub__version--pending')
    versionEl.classList.remove('hub__version--slow')
  }

  const slowTimer = window.setTimeout(() => {
    if (releaseFetchResolved || !versionEl || !window.SoleaI18n) return
    versionEl.classList.add('hub__version--slow')
    versionEl.textContent = window.SoleaI18n.t('hub.versionSlow')
  }, 1600)

  const applyFallbackDirect = () => {
    window.clearTimeout(slowTimer)
    releaseFetchResolved = true
    cachedReleaseVersion = CONFIG.fallback.version
    setDownloadAnchor(btn, CONFIG.fallback.winSetup, 'Solea-Pixel-Setup-26.5.3.exe')
    setDownloadAnchor(btnMac, CONFIG.fallback.macDmg, 'Solea-Pixel-mac.dmg')
    if (btnMac) {
      btnMac.removeAttribute('aria-disabled')
      btnMac.classList.remove('dl-card__btn--disabled')
    }
    applyHubVersionLine()
    if (statVersion) statVersion.textContent = CONFIG.fallback.version
  }

  try {
    const api = window.SoleaGithubReleases
    if (!api?.resolveDownloads) {
      applyFallbackDirect()
      return
    }

    const resolved = await api.resolveDownloads({
      fallbackVersion: CONFIG.fallback.version,
    })
    const winAsset = resolved.winAsset
    const macAsset = resolved.macAsset

    if (!winAsset && !macAsset) {
      applyFallbackDirect()
      return
    }

    cachedReleaseVersion =
      resolved.winVersion ||
      api.normalizeVersion(resolved.releases[0]?.tag_name) ||
      CONFIG.fallback.version
    releaseFetchResolved = true
    window.clearTimeout(slowTimer)

    if (winAsset?.browser_download_url) {
      setDownloadAnchor(btn, winAsset.browser_download_url, winAsset.name)
    } else {
      setDownloadAnchor(btn, CONFIG.fallback.winSetup, 'Solea-Pixel-Setup-26.5.3.exe')
    }

    if (macAsset?.browser_download_url) {
      setDownloadAnchor(btnMac, macAsset.browser_download_url, macAsset.name)
      if (btnMac) {
        btnMac.removeAttribute('aria-disabled')
        btnMac.classList.remove('dl-card__btn--disabled')
      }
    } else if (btnMac) {
      setDownloadAnchor(btnMac, CONFIG.fallback.macDmg, 'Solea-Pixel-mac.dmg')
      btnMac.removeAttribute('aria-disabled')
      btnMac.classList.remove('dl-card__btn--disabled')
    }

    applyHubVersionLine()
    if (statVersion) statVersion.textContent = cachedReleaseVersion || '—'
  } catch {
    applyFallbackDirect()
  }
}

function initTilt() {
  const wrap = document.getElementById('tilt-wrap')
  const inner = document.getElementById('tilt-inner')
  if (!wrap || !inner) return

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  let ax = 0
  let ay = 0
  let px = 0
  let py = 0
  let pointerInside = false
  let raf = 0

  const tick = () => {
    const toward = pointerInside ? 0.18 : 0.1
    px += (ax - px) * toward
    py += (ay - py) * toward

    const hover = wrap.matches(':hover')
    const maxDeg = hover ? 15 : 10
    /* Vers le curseur (repère écran : py bas = +). rotateX(-py) + rotateY(px) = coin sous la souris qui se rapproche. */
    const k = 1.85 * maxDeg
    const rotX = -py * k
    const rotY = px * k

    const tz = hover ? 18 : 8 + 12 * Math.min(1, Math.hypot(px, py) * 2)

    inner.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(${tz}px)`

    const settled = Math.abs(px) < 0.004 && Math.abs(py) < 0.004
    if (settled && !hover) {
      inner.style.transform = ''
      raf = 0
      return
    }
    raf = requestAnimationFrame(tick)
  }

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(tick)
  }

  const setPointer = (e) => {
    if (!e.isPrimary) return
    const r = wrap.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return
    const p =
      window.SoleaSiteFit && typeof window.SoleaSiteFit.point === 'function'
        ? window.SoleaSiteFit.point(e.clientX, e.clientY)
        : { x: e.clientX, y: e.clientY }
    ax = (p.x - r.left) / r.width - 0.5
    ay = (p.y - r.top) / r.height - 0.5
    pointerInside = true
    schedule()
  }

  wrap.addEventListener('pointerenter', () => {
    pointerInside = true
    schedule()
  })

  wrap.addEventListener('pointermove', setPointer, { passive: true })

  const release = () => {
    pointerInside = false
    ax = 0
    ay = 0
    schedule()
  }

  wrap.addEventListener('pointerleave', release)
  wrap.addEventListener('pointercancel', release)
}

function scrollSectionToTop(el, root, behavior) {
  const rr = root.getBoundingClientRect()
  const er = el.getBoundingClientRect()
  const nextTop = root.scrollTop + (er.top - rr.top)
  root.scrollTo({ top: Math.max(0, nextTop), behavior })
}

function openLegalDialog() {
  const dialog = document.getElementById('legal-dialog')
  if (!dialog) return
  if (dialog.open) {
    dialog.querySelector('.legal-dialog__close')?.focus()
    return
  }
  if (typeof dialog.showModal === 'function') {
    dialog.showModal()
  } else {
    dialog.setAttribute('open', '')
  }
  dialog.querySelector('.legal-dialog__close')?.focus()
}

function initLegalDialog() {
  const dialog = document.getElementById('legal-dialog')
  const frame = dialog?.querySelector('.legal-dialog__frame')
  if (!dialog || !frame) return

  frame.addEventListener('click', (e) => {
    if (e.target === frame) dialog.close()
  })

  dialog.querySelectorAll('[data-legal-dismiss]').forEach((btn) => {
    btn.addEventListener('click', () => dialog.close())
  })

  /* footer-solea.js may already bind the same opener */
  if (window.__soleaLegalModalBound) return
  window.__soleaLegalModalBound = true

  document.body.addEventListener('click', (e) => {
    const trigger = e.target.closest('a.js-legal-modal-open')
    if (!trigger) return
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    openLegalDialog()
  })
}

function openSmartscreenHelpDialog() {
  const dialog = document.getElementById('smartscreen-help-dialog')
  if (!dialog) return
  if (typeof dialog.showModal === 'function') {
    dialog.showModal()
  } else {
    dialog.setAttribute('open', '')
  }
  dialog.querySelector('.legal-dialog__close')?.focus()
}

function initSmartscreenHelpDialog() {
  const dialog = document.getElementById('smartscreen-help-dialog')
  const frame = dialog?.querySelector('.legal-dialog__frame')
  if (!dialog || !frame) return

  frame.addEventListener('click', (e) => {
    if (e.target === frame) dialog.close()
  })

  dialog.querySelectorAll('[data-smartscreen-dismiss]').forEach((btn) => {
    btn.addEventListener('click', () => dialog.close())
  })

  document.getElementById('btn-smartscreen-more')?.addEventListener('click', () => {
    openSmartscreenHelpDialog()
  })
}

function redirectMovedHashes() {
  const raw = (location.hash || '').replace(/^#/, '')
  const dest =
    raw === 'downloads' ? '/downloads/' : raw === 'faq' ? '/faq/' : raw === 'legal' ? '/legal/' : ''
  if (!dest) return false
  if (!document.getElementById('hub')) return false
  location.replace(dest)
  return true
}

function initSnapPage() {
  const root = document.querySelector('.snap-root')
  if (!root) return
  if (redirectMovedHashes()) return

  /* Pages séparées : garder le scroll interne, sans réécrire l’URL en #hub. */
  if (!document.getElementById('hub')) {
    const navEl = document.querySelector('.nav')
    const forwardWheelToRoot = (e) => {
      if (e.ctrlKey || e.metaKey) return
      if ([...document.querySelectorAll('dialog')].some((d) => d.open)) return
      e.preventDefault()
      root.scrollTop += e.deltaY
    }
    navEl?.addEventListener('wheel', forwardWheelToRoot, { passive: false })
    const syncStandaloneNav = () => {
      document.documentElement.toggleAttribute('data-nav-scrolled', root.scrollTop >= 56)
    }
    root.addEventListener('scroll', () => requestAnimationFrame(syncStandaloneNav), { passive: true })
    syncStandaloneNav()
    return
  }

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual'
  }

  const sections = [...root.querySelectorAll('.site-section[id]')]
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]')]
  const fabTop = document.getElementById('fab-top')
  /** Pixels de scroll dans `.snap-root` avant d’afficher la barre nav « pleine » (fond + verre). */
  const NAV_ELEVATE_AFTER_PX = 56

  let lockNavSyncUntil = 0

  const syncNavScrollState = () => {
    const elevated = root.scrollTop >= NAV_ELEVATE_AFTER_PX
    document.documentElement.toggleAttribute('data-nav-scrolled', elevated)
  }

  const setActiveNav = (id) => {
    const next = id || 'hub'
    const ds = document.documentElement.getAttribute('data-active-section')
    if (next === activeSectionId && ds === next) return
    activeSectionId = next
    document.documentElement.dataset.activeSection = activeSectionId
    navLinks.forEach((a) => {
      const h = a.getAttribute('href')
      a.classList.toggle('is-active', h === `#${activeSectionId}`)
    })
  }

  const updateFabVisibility = () => {
    if (!fabTop) return
    const show = root.scrollTop > 180
    fabTop.hidden = !show
  }

  const afterScrollLayout = () => {
    updateFabVisibility()
    syncNavScrollState()
  }

  const scrollToId = (id, behavior = 'smooth') => {
    const el = document.getElementById(id)
    if (!el || !root.contains(el)) return
    const section = el.closest('.site-section[id]')
    const navSectionId = section?.id || id
    const duration = behavior === 'smooth' ? 820 : 140
    lockNavSyncUntil = performance.now() + duration
    setActiveNav(navSectionId)
    scrollSectionToTop(el, root, behavior)
    replaceLocationHash(navSectionId)
    afterScrollLayout()
    // Scroll `smooth` : le `scrollTop` n’est pas encore à jour ici — resync après l’animation
    if (behavior === 'smooth') {
      window.setTimeout(() => {
        afterScrollLayout()
      }, duration + 50)
    }
  }

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    const href = a.getAttribute('href')
    if (!href || href === '#') return
    const id = href.slice(1)
    const target = document.getElementById(id)
    if (!target || !root.contains(target)) return
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
      e.preventDefault()
      scrollToId(id, 'smooth')
    })
  })

  const syncFromScroll = () => {
    // Toujours aligner FAB + barre nav sur le `scrollTop` réel (même pendant le verrou des onglets actifs).
    afterScrollLayout()

    if (performance.now() < lockNavSyncUntil) return
    const maxScroll = Math.max(0, root.scrollHeight - root.clientHeight)
    if (sections.length && root.scrollTop >= maxScroll - 6) {
      setActiveNav(sections[sections.length - 1].id)
      return
    }
    const rr = root.getBoundingClientRect()
    let best = sections[0]
    let bestVis = -1
    for (const s of sections) {
      const sr = s.getBoundingClientRect()
      const top = Math.max(sr.top, rr.top)
      const bottom = Math.min(sr.bottom, rr.bottom)
      const vis = Math.max(0, bottom - top)
      if (vis > bestVis) {
        bestVis = vis
        best = s
      }
    }
    if (best?.id) setActiveNav(best.id)
  }

  root.addEventListener(
    'scroll',
    () => {
      requestAnimationFrame(syncFromScroll)
    },
    { passive: true },
  )

  root.addEventListener(
    'scrollend',
    () => {
      afterScrollLayout()
    },
    { passive: true },
  )

  /**
   * La nav est `position: fixed` : la molette au-dessus ne scrollait pas `.snap-root`.
   * On applique le delta sur le conteneur principal (sans passive pour pouvoir preventDefault).
   */
  const navEl = document.querySelector('.nav')
  const forwardWheelToRoot = (e) => {
    if (e.ctrlKey || e.metaKey) return
    if ([...document.querySelectorAll('dialog')].some((d) => d.open)) return
    e.preventDefault()
    root.scrollTop += e.deltaY
  }
  navEl?.addEventListener('wheel', forwardWheelToRoot, { passive: false })
  fabTop?.addEventListener('wheel', forwardWheelToRoot, { passive: false })

  fabTop?.addEventListener('click', () => {
    const first = sections[0]
    if (first) scrollToId(first.id, 'smooth')
    else root.scrollTo({ top: 0, behavior: 'smooth' })
  })

  const hasValidSectionHash = (hashRaw) => {
    if (!hashRaw || hashRaw === 'legal') return false
    const el = document.getElementById(hashRaw)
    return Boolean(el && root.contains(el))
  }

  const snapToHomeUnlessDeepLink = () => {
    const raw = (location.hash || '').replace(/^#/, '')
    if (raw === 'legal') return
    if (hasValidSectionHash(raw)) return
    root.scrollTop = 0
    replaceLocationHash('hub')
    setActiveNav('hub')
    afterScrollLayout()
  }

  const applyInitialRoute = () => {
    const raw = (location.hash || '').replace(/^#/, '')
    if (raw === 'legal') {
      openLegalDialog()
      replaceLocationHash('hub')
      root.scrollTop = 0
      setActiveNav('hub')
      afterScrollLayout()
      return
    }
    const valid = hasValidSectionHash(raw)

    if (!valid) {
      root.scrollTop = 0
      replaceLocationHash('hub')
      setActiveNav('hub')
      afterScrollLayout()
      return
    }

    scrollToId(raw, 'auto')
  }

  applyInitialRoute()

  window.addEventListener('load', () => {
    snapToHomeUnlessDeepLink()
  })
  window.addEventListener('pageshow', () => {
    snapToHomeUnlessDeepLink()
  })
  window.addEventListener('hashchange', () => {
    if (redirectMovedHashes()) return
    const raw = (location.hash || '').replace(/^#/, '')
    if (!raw) {
      root.scrollTop = 0
      replaceLocationHash('hub')
      setActiveNav('hub')
      afterScrollLayout()
      return
    }
    if (raw === 'legal') {
      location.replace('/legal/')
      return
    }
    const el = document.getElementById(raw)
    if (el && root.contains(el)) scrollToId(raw, 'smooth')
  })
}

function initMobileNav() {
  const burger = document.getElementById('nav-burger')
  const panel = document.getElementById('site-nav-panel')
  const dock = document.getElementById('site-nav-dock')
  if (!burger || !panel || !dock) return

  const labelKey = () =>
    document.documentElement.hasAttribute('data-nav-open') ? 'nav.menuClose' : 'nav.menuOpen'

  const syncAria = () => {
    const open = document.documentElement.hasAttribute('data-nav-open')
    burger.setAttribute('aria-expanded', open ? 'true' : 'false')
    const t = window.SoleaI18n?.t
    const key = labelKey()
    if (typeof t === 'function') burger.setAttribute('aria-label', t(key))
    else burger.setAttribute('data-i18n-aria', key)
  }

  const close = () => {
    document.documentElement.removeAttribute('data-nav-open')
    syncAria()
  }

  const toggle = () => {
    if (document.documentElement.hasAttribute('data-nav-open')) close()
    else {
      document.documentElement.setAttribute('data-nav-open', '')
      syncAria()
    }
  }

  burger.addEventListener('click', (e) => {
    e.preventDefault()
    e.stopPropagation()
    toggle()
  })

  dock.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.stopPropagation()
      close()
    })
  })

  /* Fermer au tap hors menu — pointerdown (mobile) + click (desktop) */
  const onOutside = (e) => {
    if (!document.documentElement.hasAttribute('data-nav-open')) return
    if (panel.contains(e.target) || burger.contains(e.target)) return
    close()
  }
  document.addEventListener('pointerdown', onOutside)
  document.addEventListener('click', onOutside)

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close()
  })

  window.addEventListener('resize', () => {
    if (window.matchMedia('(min-width: 901px)').matches) close()
  })

  window.addEventListener('solea-lang-change', () => syncAria())
  syncAria()
}

function initTypewriter() {
  const el = document.getElementById('typewriter-target')
  if (!el) return

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = TYPEWRITER_WORDS.join(' · ')
    return
  }

  let wi = 0
  let pos = 0
  let pause = 0
  let del = false

  window.setInterval(() => {
    if (document.hidden) return
    if (pause > 0) {
      pause--
      return
    }
    const w = TYPEWRITER_WORDS[wi % TYPEWRITER_WORDS.length]
    if (!del) {
      pos++
      el.textContent = w.slice(0, pos)
      if (pos >= w.length) {
        del = true
        pause = 28
      }
    } else {
      pos--
      el.textContent = w.slice(0, Math.max(0, pos))
      if (pos <= 0) {
        del = false
        wi++
        pause = 10
      }
    }
  }, 42)
}

function initSectionInview(sectionId, inviewClass) {
  const el = document.getElementById(sectionId)
  if (!el) return

  const mark = () => {
    el.classList.add(inviewClass)
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    mark()
    return
  }

  const root = document.querySelector('.snap-root')
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        mark()
        io.disconnect()
      }
    },
    { root: root ?? undefined, threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
  )

  queueMicrotask(() => {
    io.observe(el)
  })

  window.setTimeout(() => {
    if (el.classList.contains(inviewClass)) return
    const r = el.getBoundingClientRect()
    const vh = window.SoleaSiteFit ? window.SoleaSiteFit.height() : window.innerHeight || 0
    if (r.top < vh * 0.92 && r.bottom > vh * 0.08) mark()
  }, 450)
}

function initFaqAriaExpanded() {
  document.querySelectorAll('.faq__item').forEach((details) => {
    const sum = details.querySelector('summary')
    if (!sum) return
    const sync = () => {
      sum.setAttribute('aria-expanded', details.open ? 'true' : 'false')
    }
    sync()
    details.addEventListener('toggle', sync)
  })
}

document.addEventListener('DOMContentLoaded', () => {
  if (redirectMovedHashes()) return
  if (window.SoleaI18n) window.SoleaI18n.init()
  initLegalDialog()
  initSmartscreenHelpDialog()
  void loadLatestRelease()
  initTilt()
  initSnapPage()
  initFaqAriaExpanded()
  initSectionInview('hub', 'hub--inview')
  initSectionInview('discover', 'discover--inview')
  initSectionInview('features', 'features--inview')
  initSectionInview('downloads', 'downloads--inview')
  initSectionInview('faq', 'faq--inview')
  initTypewriter()
  initMobileNav()

  window.addEventListener('solea-lang-change', () => {
    applyHubVersionLine()
  })
})
