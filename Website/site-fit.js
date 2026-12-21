/**
 * Garde la composition de référence 2520×1440 sur les écrans desktop.
 * 1920×1080 reprend les mêmes proportions que 2520×1440.
 */
;(function () {
  var REF_W = 2520
  var REF_H = 1440
  var MIN_W = 1100
  var MIN_H = 640

  function fitted() {
    return document.documentElement.classList.contains('site-fit')
  }

  function scale() {
    if (!fitted()) return 1
    var value = Number(document.documentElement.style.getPropertyValue('--fit-scale'))
    return value > 0 ? value : 1
  }

  function apply() {
    var w = window.innerWidth
    var h = window.innerHeight
    var root = document.documentElement
    var fit = w >= MIN_W && h >= MIN_H
    if (!fit) {
      root.classList.remove('site-fit')
      root.style.removeProperty('--fit-scale')
      root.style.removeProperty('--fit-w')
      root.style.removeProperty('--fit-h')
      syncScrollbar()
      return
    }
    var next = Math.min(w / REF_W, h / REF_H)
    root.classList.add('site-fit')
    root.style.setProperty('--fit-scale', String(next))
    root.style.setProperty('--fit-w', w / next + 'px')
    root.style.setProperty('--fit-h', h / next + 'px')
    syncScrollbar()
  }

  /* Certains navigateurs renvoient getBoundingClientRect hors zoom, d’autres déjà zoomé. */
  function rectsAreLayout() {
    if (!fitted() || !document.body) return false
    var rect = document.body.getBoundingClientRect()
    var layoutW = document.body.offsetWidth
    if (!layoutW || !rect.width) return false
    return Math.abs(rect.width - layoutW) < 4 && Math.abs(rect.width * scale() - layoutW) > 6
  }

  function viewWidth() {
    return fitted() ? window.innerWidth / scale() : window.innerWidth
  }

  function viewHeight() {
    return fitted() ? window.innerHeight / scale() : window.innerHeight
  }

  function point(clientX, clientY) {
    if (!fitted() || !document.body) return { x: clientX, y: clientY }
    if (!rectsAreLayout()) return { x: clientX, y: clientY }
    var s = scale()
    var rect = document.body.getBoundingClientRect()
    var visualLeft = (window.innerWidth - rect.width * s) / 2
    var visualTop = 0
    return {
      x: rect.left + (clientX - visualLeft) / s,
      y: rect.top + (clientY - visualTop) / s,
    }
  }

  function toLocal(clientX, clientY, el) {
    if (!el) return { x: clientX, y: clientY }
    var rect = el.getBoundingClientRect()
    var drawW = el.clientWidth || rect.width || 1
    var drawH = el.clientHeight || rect.height || 1
    var left = rect.left
    var top = rect.top
    var width = rect.width || drawW
    var height = rect.height || drawH
    if (fitted() && rectsAreLayout()) {
      var s = scale()
      left *= s
      top *= s
      width *= s
      height *= s
    }
    return {
      x: ((clientX - left) / (width || 1)) * drawW,
      y: ((clientY - top) / (height || 1)) * drawH,
    }
  }

  function visualTop(el) {
    if (!el) return 0
    var rect = el.getBoundingClientRect()
    if (fitted() && rectsAreLayout()) return rect.top * scale()
    return rect.top
  }

  var bar = null
  var thumb = null
  var drag = null
  var scrollTarget = null

  function ensureBar() {
    if (bar || !document.documentElement) return
    bar = document.createElement('div')
    bar.className = 'site-scroll'
    bar.hidden = true
    bar.setAttribute('aria-hidden', 'true')
    thumb = document.createElement('div')
    thumb.className = 'site-scroll__thumb'
    bar.appendChild(thumb)
    document.documentElement.appendChild(bar)

    thumb.addEventListener('pointerdown', onThumbDown)
    bar.addEventListener('pointerdown', onTrackDown)
    bar.addEventListener(
      'wheel',
      function (e) {
        if (!scrollTarget) return
        scrollTarget.scrollTop += e.deltaY
        e.preventDefault()
      },
      { passive: false }
    )
    window.addEventListener('pointermove', onDragMove)
    window.addEventListener('pointerup', onDragEnd)
    window.addEventListener('pointercancel', onDragEnd)
  }

  function pageScroller() {
    var snap = document.querySelector('.snap-root')
    if (snap && snap.scrollHeight > snap.clientHeight + 2) return snap
    if (document.body && document.body.scrollHeight > document.body.clientHeight + 2) return document.body
    var root = document.documentElement
    if (root.scrollHeight > root.clientHeight + 2) return root
    return null
  }

  function bindScroller(next) {
    if (scrollTarget === next) return
    if (scrollTarget) {
      scrollTarget.removeEventListener('scroll', syncScrollbar)
    }
    scrollTarget = next
    if (scrollTarget) {
      scrollTarget.addEventListener('scroll', syncScrollbar, { passive: true })
    }
  }

  function syncScrollbar() {
    if (!document.body) return
    ensureBar()
    if (!bar) return
    if (!fitted()) {
      bar.hidden = true
      bindScroller(null)
      return
    }
    var target = pageScroller()
    bindScroller(target)
    if (!target) {
      bar.hidden = true
      return
    }
    var top = 0
    if (target.classList && target.classList.contains('snap-root')) {
      top = Math.max(0, visualTop(target))
    }
    var trackH = Math.max(0, window.innerHeight - top)
    var maxScroll = target.scrollHeight - target.clientHeight
    if (trackH < 24 || maxScroll <= 1) {
      bar.hidden = true
      return
    }
    var thumbH = Math.max(36, Math.round((target.clientHeight / target.scrollHeight) * trackH))
    if (thumbH > trackH) thumbH = trackH
    var travel = Math.max(0, trackH - thumbH)
    var y = maxScroll > 0 ? (target.scrollTop / maxScroll) * travel : 0
    bar.hidden = false
    bar.style.top = top + 'px'
    bar.style.height = trackH + 'px'
    thumb.style.height = thumbH + 'px'
    thumb.style.transform = 'translateY(' + y + 'px)'
  }

  function onThumbDown(e) {
    if (!scrollTarget || e.button) return
    e.preventDefault()
    e.stopPropagation()
    drag = {
      startY: e.clientY,
      startScroll: scrollTarget.scrollTop,
      trackH: bar.clientHeight,
      thumbH: thumb.offsetHeight,
    }
    thumb.setPointerCapture(e.pointerId)
  }

  function onTrackDown(e) {
    if (!scrollTarget || e.target === thumb || e.button) return
    var rect = bar.getBoundingClientRect()
    var thumbH = thumb.offsetHeight
    var travel = Math.max(1, rect.height - thumbH)
    var y = e.clientY - rect.top - thumbH / 2
    var ratio = Math.min(1, Math.max(0, y / travel))
    scrollTarget.scrollTop = ratio * (scrollTarget.scrollHeight - scrollTarget.clientHeight)
  }

  function onDragMove(e) {
    if (!drag || !scrollTarget) return
    var travel = Math.max(1, drag.trackH - drag.thumbH)
    var maxScroll = scrollTarget.scrollHeight - scrollTarget.clientHeight
    scrollTarget.scrollTop = drag.startScroll + ((e.clientY - drag.startY) / travel) * maxScroll
  }

  function onDragEnd() {
    drag = null
  }

  window.SoleaSiteFit = {
    width: function () {
      return fitted() ? viewWidth() : window.innerWidth
    },
    height: function () {
      return fitted() ? viewHeight() : window.innerHeight
    },
    viewWidth: viewWidth,
    viewHeight: viewHeight,
    scale: scale,
    point: point,
    toLocal: toLocal,
  }

  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('scroll', syncScrollbar, { passive: true, capture: true })
  if (window.visualViewport) window.visualViewport.addEventListener('resize', apply)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncScrollbar)
  } else {
    syncScrollbar()
  }
  window.addEventListener('load', syncScrollbar)
})()
