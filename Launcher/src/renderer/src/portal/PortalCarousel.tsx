/** PORTAL UI 26.1 — modpack carousel (full-bleed + switch motion) */
import { useEffect, useMemo, useState } from 'react'
import { HomeTagPill } from '../HomeTagPill'
import { homeTagsForModpack } from '../homeTagPresets'
import { MODPACK_THEME, isModpackId, type ModpackIdUi } from '../modpackTheme'
import {
  PortalIconChevronLeft,
  PortalIconChevronRight,
  PortalIconChevronUp
} from './PortalIcons'

export type PortalCarouselPack = {
  id: string
  displayName: string
  description: string
}

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  packs: PortalCarouselPack[]
  index: number
  onIndexChange: (next: number) => void
  onSelectPlay: (id: ModpackIdUi) => void
  onGoHome: () => void
  reduceMotion?: boolean
}

export function PortalCarousel({
  t,
  packs,
  index,
  onIndexChange,
  onSelectPlay,
  onGoHome,
  reduceMotion
}: Props) {
  const safeIndex = packs.length ? ((index % packs.length) + packs.length) % packs.length : 0
  const center = packs[safeIndex]
  const centerWall =
    center && isModpackId(center.id) ? MODPACK_THEME[center.id].wallpaper : ''

  const [bgA, setBgA] = useState(centerWall)
  const [bgB, setBgB] = useState(centerWall)
  const [useA, setUseA] = useState(true)
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    if (!centerWall) return
    const current = useA ? bgA : bgB
    if (centerWall === current) return
    if (useA) setBgB(centerWall)
    else setBgA(centerWall)
    setUseA((v) => !v)
    if (reduceMotion) return
    setSwitching(true)
    const id = window.setTimeout(() => setSwitching(false), 420)
    return () => window.clearTimeout(id)
  }, [centerWall]) // eslint-disable-line react-hooks/exhaustive-deps -- crossfade on wallpaper change only

  const windowPacks = useMemo(() => {
    if (!packs.length) return [] as { pack: PortalCarouselPack; offset: number; absIndex: number }[]
    const offsets = [-2, -1, 0, 1, 2]
    return offsets.map((offset) => {
      const absIndex = (safeIndex + offset + packs.length * 5) % packs.length
      return { pack: packs[absIndex]!, offset, absIndex }
    })
  }, [packs, safeIndex])

  const go = (delta: number) => {
    if (!packs.length) return
    onIndexChange((safeIndex + delta + packs.length) % packs.length)
  }

  return (
    <section
      className="portal-section portal-carousel"
      data-portal-section="carousel"
      aria-label={t('portal.carousel')}
    >
      <div className="portal-carousel__bg-stack" aria-hidden>
        <div
          className={`portal-carousel__bg${useA ? ' is-active' : ''}`}
          style={bgA ? { backgroundImage: `url(${bgA})` } : undefined}
        />
        <div
          className={`portal-carousel__bg${!useA ? ' is-active' : ''}`}
          style={bgB ? { backgroundImage: `url(${bgB})` } : undefined}
        />
      </div>
      <div className="portal-carousel__veil" aria-hidden />
      {!reduceMotion ? <div className="portal-carousel__fx" aria-hidden /> : null}

      <button
        type="button"
        className="portal-carousel__up portal-rift-hover"
        aria-label={t('portal.backHome')}
        onClick={onGoHome}
      >
        <PortalIconChevronUp />
      </button>

      <div className="portal-carousel__stage">
        <button
          type="button"
          className="portal-carousel__nav portal-carousel__nav--prev portal-rift-hover"
          aria-label={t('portal.prevPack')}
          onClick={() => go(-1)}
        >
          <PortalIconChevronLeft />
        </button>

        <div
          className={`portal-carousel__track${switching ? ' is-switching' : ''}`}
          role="list"
        >
          {!packs.length ? (
            <p className="portal-carousel__empty" role="status">
              {t('portal.searchEmpty')}
            </p>
          ) : null}
          {windowPacks.map(({ pack, offset, absIndex }) => {
            const theme = isModpackId(pack.id) ? MODPACK_THEME[pack.id] : null
            const isCenter = offset === 0
            const tags = homeTagsForModpack(pack.id)
            const visibleTags = isCenter ? tags : tags.slice(0, 2)
            return (
              <div
                key={`${pack.id}-${offset}`}
                role="listitem"
                className={`portal-card${isCenter ? ' is-center' : ''}`}
                data-offset={offset}
                aria-current={isCenter ? 'true' : undefined}
                tabIndex={0}
                onClick={() => {
                  if (isCenter && isModpackId(pack.id)) onSelectPlay(pack.id)
                  else onIndexChange(absIndex)
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return
                  e.preventDefault()
                  if (isCenter && isModpackId(pack.id)) onSelectPlay(pack.id)
                  else onIndexChange(absIndex)
                }}
              >
                <div
                  className="portal-card__art"
                  style={theme ? { backgroundImage: `url(${theme.wallpaper})` } : undefined}
                  aria-hidden
                >
                  {theme?.sidebarIcon ? (
                    <img
                      className="portal-card__logo"
                      src={theme.sidebarIcon}
                      alt=""
                      draggable={false}
                    />
                  ) : null}
                </div>
                <div className="portal-card__meta">
                  <p className="portal-card__name">{pack.displayName}</p>
                  {visibleTags.length > 0 ? (
                    <div className="portal-card__tags" role="list" aria-label={t('portal.packTags')}>
                      {visibleTags.map((presetId) => (
                        <HomeTagPill
                          key={presetId}
                          presetId={presetId}
                          label={t(`home.tagPreset.${presetId}.label`)}
                          description={t(`home.tagPreset.${presetId}.desc`)}
                        />
                      ))}
                    </div>
                  ) : null}
                  <p className="portal-card__desc">{pack.description}</p>
                  {isCenter && isModpackId(pack.id) ? (
                    <span className="portal-cta-rim">
                      <button
                        type="button"
                        className="portal-card__play portal-rift-hover"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectPlay(pack.id)
                        }}
                      >
                        {t('portal.play')}
                      </button>
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        <button
          type="button"
          className="portal-carousel__nav portal-carousel__nav--next portal-rift-hover"
          aria-label={t('portal.nextPack')}
          onClick={() => go(1)}
        >
          <PortalIconChevronRight />
        </button>
      </div>
    </section>
  )
}
