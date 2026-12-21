/**
 * Injecte le footer multi-colonnes Solea Pixel en bas de page.
 */
;(function () {
  function mount() {
    if (document.querySelector('.site-footer[data-solea-footer]')) return

    /* Remplace l’ancien plan du site SEO s’il est encore présent */
    document.querySelectorAll('footer.seo-footer').forEach(function (el) {
      el.remove()
    })

    const html = `<footer class="site-footer" data-solea-footer role="contentinfo">
  <div class="site-footer__inner">
    <div class="site-footer__grid">
      <div class="site-footer__brand">
        <a class="site-footer__brand-row" href="/" aria-label="SOLEA PIXEL">
          <img class="site-footer__logo" src="/assets/logo.png?v=s" width="36" height="36" alt="" />
          <img class="site-footer__wordmark" src="/assets/solea-pixel-wordmark.png?v=mojang" width="148" height="24" alt="SOLEA PIXEL" />
        </a>
        <p class="site-footer__brand-desc" data-i18n="footer.brandDesc"></p>
      </div>
      <div>
        <p class="site-footer__col-title" data-i18n="footer.colProduct"></p>
        <ul class="site-footer__list">
          <li><a href="/" data-i18n="footer.linkHome"></a></li>
          <li><a href="/#discover" data-i18n="footer.linkDiscover"></a></li>
          <li><a href="/downloads/" data-i18n="footer.linkDownloads"></a></li>
          <li><a href="/#features" data-i18n="footer.linkAbout"></a></li>
        </ul>
      </div>
      <div>
        <p class="site-footer__col-title" data-i18n="footer.colResources"></p>
        <ul class="site-footer__list">
          <li><a href="/faq/" data-i18n="footer.linkFaq"></a></li>
          <li><a href="https://discord.gg/DCHQMzTAa8" target="_blank" rel="noopener noreferrer" data-i18n="footer.linkDiscord"></a></li>
          <li><a href="https://modrinth.com/organization/soleapixel" target="_blank" rel="noopener noreferrer" data-i18n="footer.linkModrinth"></a></li>
          <li><a href="/downloads/" data-i18n="footer.linkDownloadsPage"></a></li>
        </ul>
      </div>
      <div>
        <p class="site-footer__col-title" data-i18n="footer.colLegal"></p>
        <ul class="site-footer__list">
          <li><a href="/#features" data-i18n="footer.linkAboutPage"></a></li>
          <li><a href="/license/" data-i18n="footer.linkLicense"></a></li>
          <li><a href="/legal/" data-i18n="footer.linkLegal"></a></li>
        </ul>
      </div>
    </div>
    <div class="site-footer__bottom">
      <p class="site-footer__copy" data-i18n="footer.copy"></p>
      <p class="site-footer__disclaimer" data-i18n="footer.disclaimer"></p>
    </div>
  </div>
</footer>`

    const wrap = document.createElement('div')
    wrap.innerHTML = html.trim()
    const footer = wrap.firstElementChild
    if (!footer) return

    /* Sur l’accueil, le scroll est dans main.snap-root — le footer doit être dedans */
    const snap = document.querySelector('main.snap-root')
    const main = document.querySelector('main')
    if (snap) {
      snap.appendChild(footer)
    } else if (main) {
      main.insertAdjacentElement('afterend', footer)
    } else {
      document.body.appendChild(footer)
    }

    ensureLegalDialog()
    bindLegalModal()

    if (window.SoleaI18n && typeof window.SoleaI18n.apply === 'function') {
      window.SoleaI18n.apply()
    }
  }

  function ensureLegalDialog() {
    if (document.getElementById('legal-dialog')) return
    const wrap = document.createElement('div')
    wrap.innerHTML = `<dialog id="legal-dialog" class="legal-dialog" aria-labelledby="legal-dialog-title">
  <div class="legal-dialog__frame">
    <div class="legal-dialog__panel">
      <header class="legal-dialog__head">
        <h2 class="legal-page__title" id="legal-dialog-title" data-i18n="legal.title">Mentions & confidentialité</h2>
        <button type="button" class="legal-dialog__close" data-legal-dismiss data-i18n-aria="legal.close" aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div class="legal-dialog__surface">
        <div class="legal-page__grid">
          <div class="legal-page__block">
            <h3 class="legal-page__h" data-i18n="legal.rightsTitle">SOLEA PIXEL rights</h3>
            <div class="legal-page__p" data-i18n="legal.rightsBody" data-i18n-html></div>
          </div>
          <div class="legal-page__block">
            <h3 class="legal-page__h" data-i18n="legal.mentionsTitle">Publisher</h3>
            <div class="legal-page__p" data-i18n="legal.mentionsBody" data-i18n-html></div>
          </div>
          <div class="legal-page__block">
            <h3 class="legal-page__h" data-i18n="legal.privacyTitle">Privacy</h3>
            <div class="legal-page__p" data-i18n="legal.privacyBody" data-i18n-html></div>
          </div>
          <div class="legal-page__block">
            <h3 class="legal-page__h" data-i18n="legal.minecraftTitle">Minecraft legal</h3>
            <div class="legal-page__p" data-i18n="legal.minecraftBody" data-i18n-html></div>
          </div>
        </div>
        <p class="legal-page__note" data-i18n="legal.cookiesNote"></p>
      </div>
    </div>
  </div>
</dialog>`
    document.body.appendChild(wrap.firstElementChild)
  }

  function openLegalDialog() {
    const dialog = document.getElementById('legal-dialog')
    if (!dialog) return
    if (dialog.open) {
      dialog.querySelector('.legal-dialog__close')?.focus()
      return
    }
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    dialog.querySelector('.legal-dialog__close')?.focus()
  }

  function bindLegalModal() {
    if (window.__soleaLegalModalBound) return
    window.__soleaLegalModalBound = true
    const dialog = document.getElementById('legal-dialog')
    const frame = dialog?.querySelector('.legal-dialog__frame')
    if (frame) {
      frame.addEventListener('click', function (e) {
        if (e.target === frame) dialog.close()
      })
    }
    document.querySelectorAll('[data-legal-dismiss]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById('legal-dialog')?.close()
      })
    })
    document.body.addEventListener('click', function (e) {
      const trigger = e.target.closest('a.js-legal-modal-open')
      if (!trigger) return
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
      e.preventDefault()
      ensureLegalDialog()
      if (window.SoleaI18n && typeof window.SoleaI18n.apply === 'function') {
        window.SoleaI18n.apply()
      }
      openLegalDialog()
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount)
  } else {
    mount()
  }
})()
