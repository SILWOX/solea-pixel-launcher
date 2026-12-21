import { homeTagsForModpack } from './homeTagPresets'
import { isModpackId, type ModpackIdUi } from './modpackTheme'

export type ModpackThemeTag =
  | 'kitchen_sink'
  | 'adventure'
  | 'horror'
  | 'apocalypse'
  | 'mythic'
  | 'challenge'
  | 'vanilla_plus'
  | 'performance'
  | 'boss'
  | 'tech'
  | 'magic'

export type ModpackSuggestion = {
  id: ModpackIdUi
  displayName: string
  logo: string
  wallpaper: string
  reasonKey: 'portal.suggestBecause' | 'portal.suggestSequel' | 'portal.suggestSimilar' | 'portal.suggestDiscover'
  reasonName: string
}

type PackProfile = {
  themes: ModpackThemeTag[]
  similar: ModpackIdUi[]
  sequelOf?: ModpackIdUi
}

const PROFILES: Record<ModpackIdUi, PackProfile> = {
  aeloria: {
    themes: ['kitchen_sink', 'adventure'],
    similar: ['earthmc']
  },
  earthmc: {
    themes: ['kitchen_sink', 'adventure'],
    similar: ['aeloria']
  },
  'palamod-recreated': {
    themes: ['tech', 'magic', 'adventure'],
    similar: ['aeloria']
  },
  'wither-storm': {
    themes: ['boss', 'adventure', 'challenge'],
    similar: ['mythic-trials-1']
  },
  'mythic-trials-1': {
    themes: ['mythic', 'challenge', 'adventure'],
    similar: ['mythic-trials-2']
  },
  'mythic-trials-2': {
    themes: ['mythic', 'challenge', 'adventure'],
    similar: ['mythic-trials-1'],
    sequelOf: 'mythic-trials-1'
  },
  bloodalypse: {
    themes: ['horror', 'apocalypse', 'adventure'],
    similar: []
  },
  'solea-optimised': {
    themes: ['vanilla_plus', 'performance'],
    similar: []
  }
}

const DISCOVER_FALLBACK: ModpackIdUi[] = [
  'aeloria',
  'earthmc',
  'mythic-trials-1',
  'bloodalypse',
  'mythic-trials-2',
  'palamod-recreated'
]

function overlap<T>(a: T[], b: T[]): number {
  const set = new Set(a)
  let n = 0
  for (const x of b) if (set.has(x)) n += 1
  return n
}

function hoursWeight(hours: number): number {
  if (hours <= 0) return 0.35
  return 1 + Math.log2(1 + hours)
}

export function pickModpackSuggestions(input: {
  packs: { id: string; displayName: string }[]
  playHoursById: Record<string, number>
  recentPackIds: string[]
  lastPlayAtById: Record<string, string | undefined>
  logoOf: (id: ModpackIdUi) => string
  wallpaperOf: (id: ModpackIdUi) => string
  limit?: number
}): ModpackSuggestion[] {
  const limit = input.limit ?? 4
  const catalog = input.packs.filter((p): p is { id: ModpackIdUi; displayName: string } => isModpackId(p.id))
  if (catalog.length === 0) return []

  const names = new Map(catalog.map((p) => [p.id, p.displayName]))
  const played = catalog
    .map((p) => {
      const hours = input.playHoursById[p.id] ?? 0
      const recentBoost = input.recentPackIds.includes(p.id) ? 1.4 : 0
      const last = input.lastPlayAtById[p.id]
      const recency =
        last && Number.isFinite(new Date(last).getTime())
          ? Math.max(0, 1 - (Date.now() - new Date(last).getTime()) / (1000 * 60 * 60 * 24 * 21))
          : 0
      return { id: p.id, hours, signal: hoursWeight(hours) + recentBoost + recency }
    })
    .filter((p) => p.hours > 0 || input.recentPackIds.includes(p.id) || input.lastPlayAtById[p.id])
    .sort((a, b) => b.signal - a.signal)

  const scored = catalog.map((pack) => {
    const profile = PROFILES[pack.id]
    const tags = homeTagsForModpack(pack.id)
    let score = 0
    let bestSource: ModpackIdUi | null = null
    let bestSourceScore = 0
    let reason: ModpackSuggestion['reasonKey'] = 'portal.suggestDiscover'

    for (const src of played) {
      if (src.id === pack.id) continue
      const srcProfile = PROFILES[src.id]
      const srcTags = homeTagsForModpack(src.id)
      let sim = 0
      sim += overlap(profile.themes, srcProfile.themes) * 2.4
      const meaningfulTags = tags.filter((tag) => tag !== 'modded_survival' && tag !== 'solea_pixel' && tag !== 'small')
      const meaningfulSrc = srcTags.filter((tag) => tag !== 'modded_survival' && tag !== 'solea_pixel' && tag !== 'small')
      sim += overlap(meaningfulTags, meaningfulSrc) * 1.1
      if (srcProfile.similar.includes(pack.id)) sim += 5.4
      if (profile.sequelOf === src.id) sim += 7.5
      if (srcProfile.sequelOf === pack.id) sim += 2.2
      const add = sim * src.signal
      score += add
      if (add > bestSourceScore) {
        bestSourceScore = add
        bestSource = src.id
        if (profile.sequelOf === src.id) reason = 'portal.suggestSequel'
        else if (srcProfile.similar.includes(pack.id)) {
          reason = 'portal.suggestSimilar'
        } else reason = 'portal.suggestBecause'
      }
    }

    const ownHours = input.playHoursById[pack.id] ?? 0
    score -= Math.log2(1 + ownHours) * 1.6
    if (played.length === 0) {
      const fallbackRank = DISCOVER_FALLBACK.indexOf(pack.id)
      score = fallbackRank >= 0 ? 20 - fallbackRank : 1
      reason = 'portal.suggestDiscover'
    }

    return { pack, score, bestSource, reason }
  })

  scored.sort((a, b) => b.score - a.score)
  const picked = scored.filter((s) => s.score > 0).slice(0, Math.max(3, Math.min(4, limit)))
  const fill = picked.length >= 3 ? picked : scored.slice(0, Math.min(4, scored.length))

  return fill.slice(0, 4).map((row) => ({
    id: row.pack.id,
    displayName: row.pack.displayName,
    logo: input.logoOf(row.pack.id),
    wallpaper: input.wallpaperOf(row.pack.id),
    reasonKey: row.reason,
    reasonName: row.bestSource ? (names.get(row.bestSource) ?? row.bestSource) : row.pack.displayName
  }))
}
