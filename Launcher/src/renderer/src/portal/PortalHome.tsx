/** PORTAL UI 26.1 — Accueil (last played + suggestions + news + liens) */
import { useEffect, useState, type ReactNode } from 'react'
import type { LauncherChangelogEntry } from '../launcherChangelog'
import { PortalIconChevronDown, PortalIconPlayMini } from './PortalIcons'
import type { ModpackSuggestion } from '../modpackSuggestions'
import { phraseKindFromReason, suggestPhrase } from '../suggestPhrases'

export type PortalSocialRow = { id: string; url: string; label: string; icon: ReactNode }

export type PortalRecentGame = {
  key: string
  packId: string
  displayName: string
  logo: string
  worldLabel: string
}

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
  recentGames: PortalRecentGame[]
  suggestions: ModpackSuggestion[]
  locale: string
  reduceMotion?: boolean
  onPlayRecent: (packId: string) => void
  onOpenSuggestion: (packId: string) => void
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
  recentGames,
  suggestions,
  locale,
  reduceMotion,
  onPlayRecent,
  onOpenSuggestion,
  social,
  onOpenSocial,
  onGoCarousel,
  renderChangelogBold,
  collabLinks
}: Props) {
  const latest = changelog.slice(0, 4)
  const [suggestIndex, setSuggestIndex] = useState(0)
  const [suggestPaused, setSuggestPaused] = useState(false)
  const safeSuggest = suggestions.length ? ((suggestIndex % suggestions.length) + suggestions.length) % suggestions.length : 0
  const currentSuggest = suggestions[safeSuggest]

  useEffect(() => {
    setSuggestIndex(0)
  }, [suggestions.map((s) => s.id).join('|')])

  useEffect(() => {
    if (reduceMotion || suggestPaused || suggestions.length < 2) return
    const id = window.setInterval(() => {
      setSuggestIndex((i) => (i + 1) % suggestions.length)
    }, 4200)
    return () => window.clearInterval(id)
  }, [reduceMotion, suggestPaused, suggestions.length])

  return (
    <section className="portal-section portal-home" data-portal-section="home" aria-label={t('portal.home')}>
      <h1 className="portal-home__title">{t('portal.home')}</h1>

      <div className="portal-home__grid">
        <div className="portal-home__left">
          <article className="portal-panel portal-last" aria-label={t('portal.lastPlayed')}>
            <p className="portal-panel__head">{t('portal.lastPlayed')}</p>
            {recentGames.length > 0 ? (
              <ul className="portal-last__list">
                {recentGames.map((game, i) => (
                  <li key={game.key} className="portal-last__row" style={{ ['--row-i' as string]: String(i) }}>
                    <img className="portal-last__logo" src={game.logo} alt="" />
                    <div className="portal-last__text">
                      <p className="portal-last__name">{game.displayName}</p>
                      <p className="portal-last__world">{game.worldLabel}</p>
                    </div>
                    <button
                      type="button"
                      className="portal-last__go portal-chrome__btn"
                      aria-label={t('portal.playRecent', { name: game.displayName })}
                      onClick={() => onPlayRecent(game.packId)}
                    >
                      <PortalIconPlayMini />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="portal-last__empty">{t('portal.lastPlayedEmpty')}</p>
            )}
          </article>

          <article
            className="portal-panel portal-suggest"
            aria-label={t('portal.suggestions')}
            onPointerEnter={() => setSuggestPaused(true)}
            onPointerLeave={() => setSuggestPaused(false)}
          >
            <p className="portal-panel__head">{t('portal.suggestions')}</p>
            {currentSuggest ? (
              <div className="portal-suggest__stage">
                <div className="portal-suggest__viewport">
                  <div
                    className={`portal-suggest__track${reduceMotion ? ' is-instant' : ''}`}
                    style={{ transform: `translateX(-${safeSuggest * 100}%)` }}
                  >
                    {suggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="portal-suggest__card"
                        aria-label={t('portal.suggestOpen', { name: s.displayName })}
                        onClick={() => onOpenSuggestion(s.id)}
                      >
                        <span
                          className="portal-suggest__art"
                          style={{ backgroundImage: `url(${s.wallpaper})` }}
                          aria-hidden
                        />
                        <span className="portal-suggest__shade" aria-hidden />
                        <img className="portal-suggest__logo" src={s.logo} alt="" />
                        <span className="portal-suggest__copy">
                          <span className="portal-suggest__name">{s.displayName}</span>
                          <span className="portal-suggest__reason">
                            {suggestPhrase(
                              phraseKindFromReason(s.reasonKey),
                              s.id,
                              s.reasonName,
                              locale
                            )}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                  {suggestions.length > 1 ? (
                    <div className="portal-suggest__dots" role="tablist" aria-label={t('portal.suggestions')}>
                      {suggestions.map((s, i) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`portal-suggest__dot${i === safeSuggest ? ' is-on' : ''}`}
                          aria-label={s.displayName}
                          aria-selected={i === safeSuggest}
                          onClick={() => setSuggestIndex(i)}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="portal-last__empty">{t('portal.suggestionsEmpty')}</p>
            )}
          </article>
        </div>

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
