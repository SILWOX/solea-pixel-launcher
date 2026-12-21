/** Recherche portail — nom ou tags `#soleapixel` / `#huge` / etc. */
import {
  HOME_TAG_PRESET_IDS,
  homeTagsForModpack,
  type HomeTagPresetId
} from '../homeTagPresets'

const TAG_ALIASES: Record<string, HomeTagPresetId> = {
  soleapixel: 'solea_pixel',
  solea_pixel: 'solea_pixel',
  'solea-pixel': 'solea_pixel',
  cobblestudio: 'cobble_studio',
  cobble_studio: 'cobble_studio',
  'cobble-studio': 'cobble_studio',
  modded_survival: 'modded_survival',
  survivemoddee: 'modded_survival',
  survie_moddee: 'modded_survival',
  'survie-moddee': 'modded_survival',
  extreme_popular: 'extreme_popular',
  extremepopular: 'extreme_popular',
  'extreme-popular': 'extreme_popular',
  most_popular: 'most_popular',
  mostpopular: 'most_popular'
}

for (const id of HOME_TAG_PRESET_IDS) {
  TAG_ALIASES[id] = id
  TAG_ALIASES[id.replace(/_/g, '')] = id
  TAG_ALIASES[id.replace(/_/g, '-')] = id
}

export function resolveTagToken(raw: string): HomeTagPresetId | null {
  const key = raw.replace(/^#/, '').trim().toLowerCase()
  if (!key) return null
  return TAG_ALIASES[key] ?? TAG_ALIASES[key.replace(/[\s-]+/g, '_')] ?? null
}

export type PackSearchItem = {
  id: string
  displayName: string
}

export type PackSearchParsed = {
  tags: HomeTagPresetId[]
  nameParts: string[]
}

export function parsePackSearchQuery(query: string): PackSearchParsed {
  const tags: HomeTagPresetId[] = []
  const nameParts: string[] = []
  for (const token of query.trim().split(/\s+/).filter(Boolean)) {
    if (token.startsWith('#')) {
      const tag = resolveTagToken(token)
      if (tag && !tags.includes(tag)) tags.push(tag)
    } else {
      nameParts.push(token.toLowerCase())
    }
  }
  return { tags, nameParts }
}

export function filterPacksBySearch(packs: PackSearchItem[], query: string): PackSearchItem[] {
  const q = query.trim()
  if (!q) return packs
  const { tags, nameParts } = parsePackSearchQuery(q)
  return packs.filter((pack) => {
    const packTags = homeTagsForModpack(pack.id)
    if (tags.length > 0 && !tags.every((tag) => packTags.includes(tag))) return false
    if (nameParts.length === 0) return true
    const hay = `${pack.displayName} ${pack.id}`.toLowerCase()
    return nameParts.every((part) => hay.includes(part))
  })
}

/** Suggestions de tags affichées dans le panneau (ordre produit). */
export const PACK_SEARCH_TAG_CHIPS: HomeTagPresetId[] = [
  'solea_pixel',
  'cobble_studio',
  'huge',
  'small',
  'medium',
  'featured',
  'vanilla',
  'popular',
  'extreme_popular',
  'modded_survival'
]
