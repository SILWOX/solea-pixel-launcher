/** PORTAL UI 26.1 — Accueil (last played + news + liens) */
import type { ReactNode } from 'react'
import type { LauncherChangelogEntry } from '../launcherChangelog'
import { PortalIconChevronDown } from './PortalIcons'

export type PortalSocialRow = { id: string; url: string; label: string; icon: ReactNode }

type LastPlayed = {
  id: string
  displayName: string
  wallpaper: string
  lastPlayLabel: string
  hint?: string | null
} | null

type CollabLinks = {
  soleaSiteUrl: string
  soleaDiscordUrl: string
  cobbleSiteUrl: string
  cobbleDiscordUrl: string
}

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  versionLabel: string
  changelog: LauncherChangelogEntry[]
  lastPlayed: LastPlayed
  onPlayLast: () => void
  social: PortalSocialRow[]
  onOpenSocial: (url: string) => void
  onGoCarousel: () => void
  renderChangelogBold: (text: string) => ReactNode
  collabLinks: CollabLinks
}

export function PortalHome({
  t,
  versionLabel,
  changelog,
  lastPlayed,
  onPlayLast,
  social,
  onOpenSocial,
  onGoCarousel,
  renderChangelogBold,
  collabLinks
}: Props) {
  const latest = changelog.slice(0, 4)

  return (
    <section className="portal-section portal-home" data-portal-section="home" aria-label={t('portal.home')}>
      <h1 className="portal-home__title">{t('portal.home')}</h1>

      <div className="portal-home__grid">
        <article className="portal-panel portal-last" aria-label={t('portal.lastPlayed')}>
          <p className="portal-panel__head">{t('portal.lastPlayed')}</p>
          {lastPlayed ? (
            <>
              <div
                className="portal-last__art"
                style={{ backgroundImage: `url(${lastPlayed.wallpaper})` }}
                aria-hidden
              />
              <h2 className="portal-last__name">{lastPlayed.displayName}</h2>
              <p className="portal-last__meta">
                {t('portal.lastPlayedOn', { date: lastPlayed.lastPlayLabel })}
                {lastPlayed.hint ? ` · ${lastPlayed.hint}` : ''}
              </p>
              <button type="button" className="portal-last__play portal-rift-hover" onClick={onPlayLast}>
                {t('portal.play')}
              </button>
            </>
          ) : (
            <p className="portal-last__empty">{t('portal.lastPlayedEmpty')}</p>
          )}
        </article>

        <article className="portal-panel portal-panel--news" aria-label={t('portal.news')}>
          <div className="portal-panel__head portal-panel__head--news">
            <span>{t('portal.news')}</span>
            <span className="portal-panel__version">{versionLabel}</span>
          </div>
          <div className="portal-panel__body portal-panel__body--news">
            <div className="portal-news-scroll">
              <article className="portal-news-announce" aria-labelledby="portal-news-announce-title">
                <p className="portal-news-announce__eyebrow">{t('portal.announce.eyebrow')}</p>
                <h2 id="portal-news-announce-title" className="portal-news-announce__title">
                  {t('portal.announce.title')}
                </h2>
                <p className="portal-news-announce__lead">{t('portal.announce.lead')}</p>

                <h3 className="portal-news-announce__h">{t('portal.announce.whoTitle')}</h3>
                <p className="portal-news-announce__p">{t('portal.announce.whoBody')}</p>

                <h3 className="portal-news-announce__h">{t('portal.announce.lookTitle')}</h3>
                <p className="portal-news-announce__p">{t('portal.announce.lookBody')}</p>

                <h3 className="portal-news-announce__h">{t('portal.announce.whyTitle')}</h3>
                <p className="portal-news-announce__p">{t('portal.announce.whyBody')}</p>

                <p className="portal-news-announce__closing">{t('portal.announce.closing')}</p>

                <div className="portal-news-announce__links" role="group" aria-label={t('portal.announce.linksAria')}>
                  <button
                    type="button"
                    className="portal-news-announce__link portal-rift-hover"
                    onClick={() => onOpenSocial(collabLinks.soleaSiteUrl)}
                  >
                    {t('portal.announce.linkSoleaSite')}
                  </button>
                  <button
                    type="button"
                    className="portal-news-announce__link portal-rift-hover"
                    onClick={() => onOpenSocial(collabLinks.cobbleSiteUrl)}
                  >
                    {t('portal.announce.linkCobbleSite')}
                  </button>
                  <button
                    type="button"
                    className="portal-news-announce__link portal-news-announce__link--discord portal-rift-hover"
                    onClick={() => onOpenSocial(collabLinks.soleaDiscordUrl)}
                  >
                    {t('portal.announce.linkSoleaDiscord')}
                  </button>
                  <button
                    type="button"
                    className="portal-news-announce__link portal-news-announce__link--discord portal-rift-hover"
                    onClick={() => onOpenSocial(collabLinks.cobbleDiscordUrl)}
                  >
                    {t('portal.announce.linkCobbleDiscord')}
                  </button>
                </div>
              </article>

              {latest.length === 0 ? (
                <p className="portal-last__empty">{t('changelog.empty')}</p>
              ) : (
                latest.map((entry) => (
                  <article key={entry.version} className="portal-news-entry">
                    <header className="portal-news-entry__head">
                      <p className="portal-news-entry__ver">{entry.version}</p>
                      {entry.date ? <p className="portal-news-entry__date">{entry.date}</p> : null}
                    </header>
                    <ul>
                      {[...(entry.added ?? []), ...(entry.changed ?? []), ...(entry.fixed ?? [])]
                        .slice(0, 5)
                        .map((line, i) => (
                          <li key={`${entry.version}-${i}`}>{renderChangelogBold(line)}</li>
                        ))}
                    </ul>
                  </article>
                ))
              )}
            </div>
          </div>
        </article>

        <article className="portal-panel portal-panel--links" aria-label={t('portal.links')}>
          <p className="portal-panel__head">{t('portal.links')}</p>
          <div className="portal-panel__body portal-panel__body--links">
            <div className="portal-links">
              {social.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="portal-links__btn portal-rift-hover"
                  onClick={() => onOpenSocial(s.url)}
                >
                  {s.icon}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </article>
      </div>

      <div className="portal-home__cta">
        <div className="portal-cta-rim">
          <button
            type="button"
            className="portal-home__play"
            onClick={(e) => {
              e.currentTarget.blur()
              onGoCarousel()
            }}
          >
            <PortalIconChevronDown className="portal-home__chev" />
            <span>{t('portal.play')}</span>
            <PortalIconChevronDown className="portal-home__chev" />
          </button>
        </div>
        <p className="portal-home__hint">{t('portal.scrollHint')}</p>
      </div>

      <p className="portal-home__legal">{t('portal.homeLegal')}</p>
    </section>
  )
}
