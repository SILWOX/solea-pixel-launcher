/** PORTAL UI — recherche modpack (nom + tags #) */
import { useEffect, useMemo, useRef, useState } from 'react'
import { PACK_SEARCH_TAG_CHIPS, filterPacksBySearch, type PackSearchItem } from './packSearch'
import { PortalIconSearch } from './PortalIcons'

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  open: boolean
  packs: PackSearchItem[]
  onClose: () => void
  onSelect: (id: string) => void
}

export function PortalPackSearch({ t, open, packs, onClose, onSelect }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) return
    setQuery('')
    const id = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const results = useMemo(() => filterPacksBySearch(packs, query), [packs, query])

  if (!open) return null

  const toggleTag = (tagId: string) => {
    const token = `#${tagId.replace(/_/g, '')}`
    const compact = `#${tagId}`
    setQuery((prev) => {
      const parts = prev.trim().split(/\s+/).filter(Boolean)
      const idx = parts.findIndex(
        (p) =>
          p.toLowerCase() === token.toLowerCase() ||
          p.toLowerCase() === compact.toLowerCase() ||
          p.toLowerCase() === `#${tagId.replace(/_/g, '-')}`.toLowerCase()
      )
      if (idx >= 0) {
        parts.splice(idx, 1)
        return parts.join(' ')
      }
      return [...parts, token].join(' ').trim()
    })
    inputRef.current?.focus()
  }

  const activeTags = new Set(
    query
      .split(/\s+/)
      .filter((p) => p.startsWith('#'))
      .map((p) => p.slice(1).toLowerCase().replace(/[-_\s]/g, ''))
  )

  return (
    <div className="portal-pack-search" role="dialog" aria-modal="true" aria-label={t('portal.search')}>
      <button type="button" className="portal-pack-search__backdrop" aria-label={t('portal.searchClose')} onClick={onClose} />
      <div className="portal-pack-search__panel">
        <header className="portal-pack-search__head">
          <span className="portal-pack-search__badge" aria-hidden>
            <PortalIconSearch className="portal-pack-search__head-ico" />
          </span>
          <div className="portal-pack-search__head-text">
            <p className="portal-pack-search__title">{t('portal.search')}</p>
            <p className="portal-pack-search__hint">{t('portal.searchHint')}</p>
          </div>
          <button type="button" className="portal-pack-search__close" onClick={onClose}>
            {t('portal.searchClose')}
          </button>
        </header>

        <label className="portal-pack-search__field">
          <PortalIconSearch className="portal-pack-search__field-ico" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('portal.searchPlaceholder')}
            aria-label={t('portal.searchPlaceholder')}
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        <section className="portal-pack-search__section" aria-label={t('portal.searchTags')}>
          <p className="portal-pack-search__section-label">{t('portal.searchTags')}</p>
          <div className="portal-pack-search__chips" role="list">
            {PACK_SEARCH_TAG_CHIPS.map((tagId) => {
              const chipKey = tagId.replace(/_/g, '')
              const active = activeTags.has(chipKey)
              return (
                <button
                  key={tagId}
                  type="button"
                  role="listitem"
                  className={`portal-pack-search__chip${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleTag(tagId)}
                >
                  #{chipKey}
                </button>
              )
            })}
          </div>
        </section>

        <section className="portal-pack-search__section portal-pack-search__section--results" aria-label={t('portal.searchResults')}>
          <div className="portal-pack-search__section-row">
            <p className="portal-pack-search__section-label">{t('portal.searchResults')}</p>
            <p className="portal-pack-search__count">{t('portal.searchResultsCount', { n: results.length })}</p>
          </div>
          <ul className="portal-pack-search__results">
            {results.length === 0 ? (
              <li className="portal-pack-search__empty">{t('portal.searchEmpty')}</li>
            ) : (
              results.map((pack) => (
                <li key={pack.id}>
                  <button
                    type="button"
                    className="portal-pack-search__result"
                    onClick={() => {
                      onSelect(pack.id)
                      onClose()
                    }}
                  >
                    <span className="portal-pack-search__result-name">{pack.displayName}</span>
                    <span className="portal-pack-search__result-id">{pack.id}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}
