/** PORTAL UI 26.1 — floating corner chrome */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  getPortalAmbientPrefs,
  setPortalAmbientEnabled,
  setPortalAmbientVolume,
  subscribePortalAmbient,
  type PortalAmbientPrefs
} from '../ui/portalAmbientMusic'
import {
  PortalIconBack,
  PortalIconCapture,
  PortalIconDownload,
  PortalIconGear,
  PortalIconMusic,
  PortalIconSearch,
  PortalIconSkin,
  PortalIconSnow,
  PortalIconUser
} from './PortalIcons'
import { PortalXmasSnow } from './PortalXmasSnow'

const XMAS_SNOW_KEY = 'solea.portal.xmasSnow'

export type PortalAccountRow = {
  uuid: string
  name: string
  offline?: boolean
}

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  /** Hide all floating chrome (e.g. while in Settings). */
  hidden?: boolean
  accountOpen: boolean
  onToggleAccount: () => void
  onCloseAccount: () => void
  onOpenSettings: () => void
  onOpenSkins: () => void
  onOpenCaptures: () => void
  onOpenDownloads: () => void
  /** Back to portal menu (shown instead of account on skins / captures). */
  onBack?: () => void
  settingsActive?: boolean
  skinsActive?: boolean
  capturesActive?: boolean
  downloadsActive?: boolean
  /** Badge count for active / queued downloads. */
  downloadsBadge?: number
  activeName: string
  activeHead: ReactNode
  accounts: PortalAccountRow[]
  activeUuid?: string | null
  renderHead: (a: PortalAccountRow, sizePx: number) => ReactNode
  onSelectAccount: (uuid: string) => void
  onAddAccount: () => void
  onRemoveAccount?: (uuid: string) => void
  hideAccount?: boolean
  /** Compte hors ligne : pas de page skin (Microsoft). */
  hideSkins?: boolean
  /** Afficher la recherche uniquement sur le carrousel modpacks. */
  showPackSearch?: boolean
  /** Recherche live (nom / #tags) → dirige le carrousel. */
  packSearchQuery?: string
  onPackSearchQueryChange?: (query: string) => void
  /** Ferme la barre : reset query, garde le pack centré. */
  onPackSearchDismiss?: () => void
}

export function PortalChrome({
  t,
  hidden,
  accountOpen,
  onToggleAccount,
  onCloseAccount,
  onOpenSettings,
  onOpenSkins,
  onOpenCaptures,
  onOpenDownloads,
  onBack,
  settingsActive,
  skinsActive,
  capturesActive,
  downloadsActive,
  downloadsBadge = 0,
  activeName,
  activeHead,
  accounts,
  activeUuid,
  renderHead,
  onSelectAccount,
  onAddAccount,
  onRemoveAccount,
  hideAccount,
  hideSkins,
  showPackSearch = false,
  packSearchQuery = '',
  onPackSearchQueryChange,
  onPackSearchDismiss
}: Props) {
  const flyoutAnchorRef = useRef<HTMLDivElement>(null)
  const flyoutRef = useRef<HTMLDivElement>(null)
  const musicAnchorRef = useRef<HTMLDivElement>(null)
  const musicFlyoutRef = useRef<HTMLDivElement>(null)
  const searchWrapRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number } | null>(null)
  const [packSearchOpen, setPackSearchOpen] = useState(false)

  const closePackSearch = () => {
    setPackSearchOpen(false)
    onPackSearchDismiss?.()
  }

  useEffect(() => {
    if (!showPackSearch && packSearchOpen) closePackSearch()
  }, [showPackSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!packSearchOpen) return
    const id = window.setTimeout(() => searchInputRef.current?.focus(), 40)
    return () => window.clearTimeout(id)
  }, [packSearchOpen])

  useEffect(() => {
    if (!packSearchOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closePackSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [packSearchOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!packSearchOpen) return
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node
      if (searchWrapRef.current?.contains(target)) return
      closePackSearch()
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [packSearchOpen]) // eslint-disable-line react-hooks/exhaustive-deps
  const [xmasSnow, setXmasSnow] = useState(() => {
    try {
      const raw = localStorage.getItem(XMAS_SNOW_KEY)
      if (raw === null) return true
      return raw === '1' || raw === 'true'
    } catch {
      return true
    }
  })
  const [reduceMotion, setReduceMotion] = useState(
    () =>
      typeof document !== 'undefined' &&
      (document.documentElement.getAttribute('data-reduce-motion') === '1' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  )

  useEffect(() => {
    const syncRm = () => {
      setReduceMotion(
        document.documentElement.getAttribute('data-reduce-motion') === '1' ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
    }
    syncRm()
    const mo = new MutationObserver(syncRm)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    mq.addEventListener('change', syncRm)
    return () => {
      mo.disconnect()
      mq.removeEventListener('change', syncRm)
    }
  }, [])

  const toggleXmasSnow = () => {
    setXmasSnow((on) => {
      const next = !on
      try {
        localStorage.setItem(XMAS_SNOW_KEY, next ? '1' : '0')
      } catch {
        /* ignore */
      }
      return next
    })
  }
  const [musicOpen, setMusicOpen] = useState(false)
  const [musicPos, setMusicPos] = useState<{ bottom: number; left: number } | null>(null)
  const [ambient, setAmbient] = useState<PortalAmbientPrefs>(() => getPortalAmbientPrefs())
  const subpageChrome = Boolean(skinsActive || capturesActive)

  useEffect(() => subscribePortalAmbient(setAmbient), [])

  useLayoutEffect(() => {
    if (!accountOpen || hidden || subpageChrome) {
      setFlyoutPos(null)
      return
    }
    const place = () => {
      const el = flyoutAnchorRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      setFlyoutPos({ top: r.bottom + 8, left: r.left })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [accountOpen, hidden, subpageChrome, accounts.length, activeName])

  useLayoutEffect(() => {
    if (!musicOpen || hidden || subpageChrome) {
      setMusicPos(null)
      return
    }
    const place = () => {
      const el = musicAnchorRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      setMusicPos({
        bottom: Math.max(12, window.innerHeight - r.top + 10),
        left: r.left
      })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [musicOpen, hidden, subpageChrome])

  useEffect(() => {
    if (!accountOpen || hidden || subpageChrome) return
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node
      if (flyoutAnchorRef.current?.contains(target)) return
      if (flyoutRef.current?.contains(target)) return
      onCloseAccount()
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [accountOpen, hidden, subpageChrome, onCloseAccount])

  useEffect(() => {
    if (!musicOpen || hidden || subpageChrome) return
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node
      if (musicAnchorRef.current?.contains(target)) return
      if (musicFlyoutRef.current?.contains(target)) return
      setMusicOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [musicOpen, hidden, subpageChrome])

  useEffect(() => {
    if (subpageChrome && accountOpen) onCloseAccount()
    if (subpageChrome && musicOpen) setMusicOpen(false)
  }, [subpageChrome, accountOpen, musicOpen, onCloseAccount])

  useEffect(() => {
    if (accountOpen && musicOpen) setMusicOpen(false)
  }, [accountOpen, musicOpen])

  const snowLayer =
    typeof document !== 'undefined'
      ? createPortal(
          <PortalXmasSnow enabled={xmasSnow} reduceMotion={reduceMotion} />,
          document.body
        )
      : null

  if (hidden) return <>{snowLayer}</>

  const flyout =
    !subpageChrome && accountOpen && flyoutPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={flyoutRef}
            className="portal-account-flyout"
            role="menu"
            aria-label={t('portal.accounts')}
            style={{ top: flyoutPos.top, left: flyoutPos.left }}
          >
            <p className="portal-account-flyout__title">{t('portal.accounts')}</p>
            <ul className="portal-account-flyout__list">
              {accounts.map((a) => (
                <li key={a.uuid} className="portal-account-flyout__row">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={activeUuid === a.uuid}
                    className={`portal-account-flyout__item portal-rift-hover${
                      activeUuid === a.uuid ? ' is-active' : ''
                    }`}
                    onClick={() => {
                      onSelectAccount(a.uuid)
                      onCloseAccount()
                    }}
                  >
                    {renderHead(a, 32)}
                    <span className="portal-account-flyout__name">{a.name}</span>
                  </button>
                  {onRemoveAccount ? (
                    <button
                      type="button"
                      className="portal-account-flyout__delete portal-rift-hover"
                      aria-label={t('home.removeAccount')}
                      title={t('home.removeAccount')}
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveAccount(a.uuid)
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path
                          d="M3 6h18M9 6V4h6v2m-7 5v9a2 2 0 002 2h4a2 2 0 002-2v-9M10 11v6M14 11v6"
                          stroke="currentColor"
                          strokeWidth="1.85"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="portal-account-flyout__add portal-rift-hover"
              onClick={() => {
                onCloseAccount()
                onAddAccount()
              }}
            >
              {t('portal.addAccount')}
            </button>
          </div>,
          document.body
        )
      : null

  const musicFlyout =
    !subpageChrome && musicOpen && musicPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={musicFlyoutRef}
            className="portal-music-flyout"
            role="dialog"
            aria-label={t('portal.music')}
            style={{ bottom: musicPos.bottom, left: musicPos.left }}
          >
            <p className="portal-music-flyout__title">{t('portal.music')}</p>
            <div className="portal-music-flyout__row">
              <span className="portal-music-flyout__label">{t('portal.musicToggle')}</span>
              <button
                type="button"
                className={`portal-music-flyout__switch portal-rift-hover${
                  ambient.enabled ? ' is-on' : ''
                }`}
                role="switch"
                aria-checked={ambient.enabled}
                onClick={() => setPortalAmbientEnabled(!ambient.enabled)}
              >
                <span className="portal-music-flyout__switch-knob" aria-hidden />
                <span className="portal-music-flyout__switch-text">
                  {ambient.enabled ? t('portal.musicOn') : t('portal.musicOff')}
                </span>
              </button>
            </div>
            <div className="portal-music-flyout__volume">
              <div className="portal-music-flyout__volume-head">
                <span className="portal-music-flyout__label">{t('portal.musicVolume')}</span>
                <span className="portal-music-flyout__pct" aria-live="polite">
                  {Math.round(ambient.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="portal-music-flyout__range"
                min={0}
                max={100}
                step={1}
                value={Math.round(ambient.volume * 100)}
                aria-label={t('portal.musicVolume')}
                disabled={!ambient.enabled}
                onChange={(e) => setPortalAmbientVolume(Number(e.target.value) / 100)}
              />
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <div
      className={`portal-chrome${subpageChrome ? ' portal-chrome--subpage' : ''}`}
      aria-hidden={false}
    >
      <div className="portal-chrome__cluster portal-chrome__cluster--tl">
        {subpageChrome && onBack ? (
          <button
            type="button"
            className="portal-chrome__btn portal-chrome__btn--back portal-rift-hover"
            aria-label={t('portal.backHome')}
            title={t('portal.backHome')}
            onClick={onBack}
          >
            <PortalIconBack />
          </button>
        ) : !hideAccount ? (
          <div className="portal-chrome__account-wrap" ref={flyoutAnchorRef}>
            <button
              type="button"
              className={`portal-chrome__pill portal-rift-hover${accountOpen ? ' is-active' : ''}`}
              aria-expanded={accountOpen}
              aria-haspopup="menu"
              aria-label={t('portal.account')}
              onClick={() => {
                setMusicOpen(false)
                onToggleAccount()
              }}
            >
              {activeHead}
              <span>{activeName}</span>
            </button>
            {flyout}
          </div>
        ) : (
          <button
            type="button"
            className="portal-chrome__btn portal-rift-hover"
            aria-label={t('portal.account')}
            onClick={onAddAccount}
          >
            <PortalIconUser />
          </button>
        )}
      </div>

      {!subpageChrome ? (
        <div className="portal-chrome__cluster portal-chrome__cluster--bl">
          {!hideSkins ? (
            <button
              type="button"
              className={`portal-chrome__btn portal-chrome__btn--dock portal-rift-hover${
                skinsActive ? ' is-active' : ''
              }`}
              aria-label={t('portal.skins')}
              aria-pressed={skinsActive ? true : undefined}
              onClick={() => {
                setMusicOpen(false)
                onCloseAccount()
                onOpenSkins()
              }}
            >
              <PortalIconSkin />
            </button>
          ) : null}
          <button
            type="button"
            className={`portal-chrome__btn portal-chrome__btn--dock portal-rift-hover${
              capturesActive ? ' is-active' : ''
            }`}
            aria-label={t('portal.captures')}
            aria-pressed={capturesActive ? true : undefined}
            onClick={() => {
              setMusicOpen(false)
              onCloseAccount()
              onOpenCaptures()
            }}
          >
            <PortalIconCapture />
          </button>
          <button
            type="button"
            className={`portal-chrome__btn portal-chrome__btn--dock portal-rift-hover${
              settingsActive ? ' is-active' : ''
            }`}
            aria-label={t('portal.settings')}
            title={t('portal.settings')}
            aria-pressed={settingsActive ? true : undefined}
            onClick={() => {
              setMusicOpen(false)
              onCloseAccount()
              onOpenSettings()
            }}
          >
            <PortalIconGear />
          </button>
          <span className="portal-chrome__downloads-wrap">
            <button
              type="button"
              className={`portal-chrome__btn portal-chrome__btn--dock portal-chrome__btn--downloads portal-rift-hover${
                downloadsActive ? ' is-active' : ''
              }`}
              aria-label={t('portal.downloads')}
              title={t('portal.downloads')}
              aria-pressed={downloadsActive ? true : undefined}
              onClick={() => {
                setMusicOpen(false)
                onCloseAccount()
                onOpenDownloads()
              }}
            >
              <PortalIconDownload />
            </button>
            {downloadsBadge > 0 ? (
              <span className="portal-chrome__dock-badge" aria-hidden>
                {downloadsBadge > 9 ? '9+' : downloadsBadge}
              </span>
            ) : null}
          </span>
          <div className="portal-chrome__music-wrap" ref={musicAnchorRef}>
            <button
              type="button"
              className={`portal-chrome__btn portal-chrome__btn--dock portal-rift-hover${
                musicOpen || ambient.enabled ? ' is-active' : ''
              }`}
              aria-label={t('portal.music')}
              title={t('portal.music')}
              aria-expanded={musicOpen}
              aria-haspopup="dialog"
              aria-pressed={ambient.enabled ? true : undefined}
              onClick={() => {
                onCloseAccount()
                setMusicOpen((o) => !o)
              }}
            >
              <PortalIconMusic />
            </button>
            {musicFlyout}
          </div>
        </div>
      ) : null}

      <div className="portal-chrome__cluster portal-chrome__cluster--br">
        {showPackSearch && onPackSearchQueryChange ? (
          <div
            ref={searchWrapRef}
            className={`portal-chrome__search${packSearchOpen ? ' is-open' : ''}`}
          >
            <div className="portal-chrome__search-clip">
              <input
                ref={searchInputRef}
                id="portal-pack-search-input"
                type="search"
                className="portal-chrome__search-input"
                value={packSearchQuery}
                onChange={(e) => onPackSearchQueryChange(e.target.value)}
                placeholder={t('portal.searchPlaceholder')}
                aria-label={t('portal.searchPlaceholder')}
                tabIndex={packSearchOpen ? 0 : -1}
                autoComplete="off"
                spellCheck={false}
                aria-hidden={!packSearchOpen}
              />
              <button
                type="button"
                className={`portal-chrome__search-toggle${
                  packSearchOpen ? ' is-active' : ''
                }`}
                aria-label={packSearchOpen ? t('portal.searchClose') : t('portal.search')}
                title={packSearchOpen ? t('portal.searchClose') : t('portal.search')}
                aria-expanded={packSearchOpen}
                aria-controls="portal-pack-search-input"
                onClick={() => {
                  setMusicOpen(false)
                  onCloseAccount()
                  if (packSearchOpen) closePackSearch()
                  else setPackSearchOpen(true)
                }}
              >
                <PortalIconSearch />
              </button>
            </div>
          </div>
        ) : null}
        <button
          type="button"
          className={`portal-chrome__btn portal-chrome__btn--dock portal-chrome__btn--xmas portal-rift-hover${
            xmasSnow ? ' is-active' : ''
          }`}
          aria-label={t('portal.xmasSnow')}
          title={t('portal.xmasSnow')}
          aria-pressed={xmasSnow}
          onClick={() => {
            setMusicOpen(false)
            onCloseAccount()
            closePackSearch()
            toggleXmasSnow()
          }}
        >
          <PortalIconSnow />
        </button>
      </div>

      {snowLayer}
    </div>
  )
}
