/** PORTAL UI 26.1 — page modpack (banner + CTA slot) */
import type { ReactNode } from 'react'
import {
  PortalIconBack,
  PortalIconConsole,
  PortalIconDownload,
  PortalIconGear,
  PortalIconRefresh
} from './PortalIcons'

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  title: string
  description: string
  wallpaper: string
  banner?: string | null
  versionLabel: string
  footerLegal: string
  reduceMotion?: boolean
  refreshBusy?: boolean
  showCheckUpdate?: boolean
  showLaunchConsole?: boolean
  downloadsBadge?: number
  onBack: () => void
  onPackSettings: () => void
  onOpenDownloads: () => void
  onRefresh: () => void
  onOpenLaunchConsole?: () => void
  cta: ReactNode
  debugSlot?: ReactNode
}

export function PortalPackPage({
  t,
  title,
  description,
  wallpaper,
  banner,
  versionLabel,
  footerLegal,
  reduceMotion,
  refreshBusy,
  showCheckUpdate,
  showLaunchConsole,
  downloadsBadge = 0,
  onBack,
  onPackSettings,
  onOpenDownloads,
  onRefresh,
  onOpenLaunchConsole,
  cta,
  debugSlot
}: Props) {
  return (
    <div className="portal-pack">
      <div
        className="portal-pack__hero"
        style={{ backgroundImage: `url(${wallpaper})` }}
        aria-hidden
      />
      <div className="portal-pack__veil" aria-hidden />
      {!reduceMotion ? <div className="portal-pack__fx" aria-hidden /> : null}

      <div className="portal-pack__top">
        <button
          type="button"
          className="portal-pack__icon-btn portal-rift-hover"
          aria-label={t('portal.backCarousel')}
          title={t('portal.backCarousel')}
          onClick={onBack}
        >
          <PortalIconBack />
        </button>
      </div>

      {debugSlot}

      <div className="portal-pack__content">
        <p className="portal-pack__eyebrow">{t('portal.packEyebrow')}</p>
        {banner ? (
          <img className="portal-pack__banner" src={banner} alt={title} draggable={false} />
        ) : (
          <h1 className="portal-pack__title">{title}</h1>
        )}
        <p className="portal-pack__desc">{description}</p>
        <div className="portal-pack__cta-row">
          {showLaunchConsole ? (
            <span className="portal-cta-rim">
              <button
                type="button"
                className="portal-pack__launch-console portal-rift-hover"
                aria-label={t('home.logConsole')}
                title={t('home.logConsole')}
                onClick={onOpenLaunchConsole}
              >
                <PortalIconConsole />
              </button>
            </span>
          ) : null}
          {cta}
          {showCheckUpdate ? (
            <span className="portal-cta-rim">
              <button
                type="button"
                className="portal-pack__check-update portal-rift-hover"
                aria-label={t('portal.refreshPack')}
                title={t('home.checkUpdateTooltip')}
                disabled={refreshBusy}
                onClick={onRefresh}
              >
                <PortalIconRefresh
                  className={refreshBusy && !reduceMotion ? 'btn-check-update-icon--spin' : undefined}
                />
              </button>
            </span>
          ) : null}
        </div>
      </div>

      <div className="portal-pack__dock-bl">
        <button
          type="button"
          className="portal-pack__settings-bl portal-pack__icon-btn portal-rift-hover"
          aria-label={t('portal.packSettings')}
          title={t('portal.packSettings')}
          onClick={onPackSettings}
        >
          <PortalIconGear />
        </button>
        <span className="portal-pack__downloads-wrap">
          <button
            type="button"
            className="portal-pack__downloads-bl portal-pack__icon-btn portal-rift-hover"
            aria-label={t('portal.downloads')}
            title={t('portal.downloads')}
            onClick={onOpenDownloads}
          >
            <PortalIconDownload />
          </button>
          {downloadsBadge > 0 ? (
            <span className="portal-pack__dock-badge" aria-hidden>
              {downloadsBadge > 9 ? '9+' : downloadsBadge}
            </span>
          ) : null}
        </span>
      </div>

      <footer className="portal-pack__footer" aria-label={versionLabel}>
        <span className="portal-pack__footer-ver">{versionLabel}</span>
        <span className="portal-pack__footer-sep" aria-hidden />
        <span className="portal-pack__footer-legal">{footerLegal}</span>
      </footer>
    </div>
  )
}
