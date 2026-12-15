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
        <a class="site-footer__brand-row" href="/">
          <img src="/assets/logo.png" width="36" height="36" alt="" />
          <span class="site-footer__brand-name">SOLEA PIXEL</span>
        </a>
        <p class="site-footer__brand-desc" data-i18n="footer.brandDesc"></p>
      </div>
      <div>
        <p class="site-footer__col-title" data-i18n="footer.colProduct"></p>
        <ul class="site-footer__list">
          <li><a href="/" data-i18n="footer.linkHome"></a></li>
          <li><a href="/#discover" data-i18n="footer.linkDiscover"></a></li>
          <li><a href="/#downloads" data-i18n="footer.linkDownloads"></a></li>
          <li><a href="/#features" data-i18n="footer.linkAbout"></a></li>
        </ul>
      </div>
      <div>
        <p class="site-footer__col-title" data-i18n="footer.colResources"></p>
        <ul class="site-footer__list">
          <li><a href="/#faq" data-i18n="footer.linkFaq"></a></li>
          <li><a href="https://discord.gg/DCHQMzTAa8" target="_blank" rel="noopener noreferrer" data-i18n="footer.linkDiscord"></a></li>
          <li><a href="https://modrinth.com/organization/soleapixel" target="_blank" rel="noopener noreferrer" data-i18n="footer.linkModrinth"></a></li>
          <li><a href="/downloads/" data-i18n="footer.linkDownloadsPage"></a></li>
          <li><a href="/faq/" data-i18n="footer.linkFaqPage"></a></li>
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

    if (window.SoleaI18n && typeof window.SoleaI18n.apply === 'function') {
      window.SoleaI18n.apply()
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount)
  } else {
    mount()
  }
})()
