import { existsSync, statSync } from 'fs'
import { join } from 'path'
import { MODPACKS, type ModpackId } from './modpacks.js'
import { getModpackActivityMap } from './modpackActivity.js'
import { listWorldPlayStamps, readLastServerHint } from './quickLaunchHint.js'

/** Le jeu a réellement démarré pour ce lancement (journal ou monde écrit ensuite). */
export function modpackPlayIsCurrent(instanceRoot: string, lastPlayAt?: string): boolean {
  const playMs = lastPlayAt ? new Date(lastPlayAt).getTime() : NaN
  if (!Number.isFinite(playMs)) return false

  const logPath = join(instanceRoot, 'logs', 'latest.log')
  if (existsSync(logPath)) {
    try {
      if (statSync(logPath).mtimeMs + 120_000 >= playMs) return true
    } catch {
      /* ignore */
    }
  }

  const saves = join(instanceRoot, 'saves')
  if (!existsSync(saves)) return false
  for (const world of listWorldPlayStamps(saves)) {
    if (world.mtimeMs + 120_000 >= playMs) return true
  }
  return false
}

export type RecentGameEntry = {
  modpackId: ModpackId
  worldName: string | null
  worldFolder: string | null
  atMs: number
  kind: 'world' | 'server' | 'pack'
}

/**
 * Up to `limit` recent sessions: worlds by last play, plus pack launches without a newer world.
 * Sorted newest first.
 */
export function listRecentGames(
  getInstanceRoot: (id: ModpackId) => string,
  limit = 5
): RecentGameEntry[] {
  const activity = getModpackActivityMap()
  const rows: RecentGameEntry[] = []

  for (const spec of MODPACKS) {
    const root = getInstanceRoot(spec.id)
    if (!existsSync(join(root, '.solea-installed.json'))) continue

    const lp = activity[spec.id]?.lastPlayAt
    const playMs = lp ? new Date(lp).getTime() : NaN
    if (!modpackPlayIsCurrent(root, lp)) continue

    const saves = join(root, 'saves')
    const worlds = existsSync(saves) ? listWorldPlayStamps(saves) : []
    let newestWorldMs = 0
    for (const w of worlds) {
      newestWorldMs = Math.max(newestWorldMs, w.mtimeMs)
      const label =
        w.name !== w.folder && (w.name === 'New World' || w.folder.startsWith(`${w.name} (`))
          ? w.folder
          : w.name
      rows.push({
        modpackId: spec.id,
        worldName: label,
        worldFolder: w.folder,
        atMs: w.mtimeMs,
        kind: 'world'
      })
    }

    if (!Number.isFinite(playMs)) continue
    if (worlds.length > 0 && playMs <= newestWorldMs + 90_000) continue

    const srv = readLastServerHint(root)
    rows.push({
      modpackId: spec.id,
      worldName: srv,
      worldFolder: null,
      atMs: playMs,
      kind: srv ? 'server' : 'pack'
    })
  }

  rows.sort((a, b) => b.atMs - a.atMs)
  return rows.slice(0, Math.max(0, limit))
}
