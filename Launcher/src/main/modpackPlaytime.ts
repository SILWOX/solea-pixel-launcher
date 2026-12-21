import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { MODPACKS, type ModpackId } from './modpacks.js'
import { getModpackActivityMap } from './modpackActivity.js'
import { modpackPlayIsCurrent } from './recentGames.js'

const TICKS_PER_HOUR = 20 * 60 * 60

function readWorldPlayTicks(worldPath: string): number {
  const statsDir = join(worldPath, 'stats')
  if (!existsSync(statsDir)) return 0
  let ticks = 0
  try {
    for (const file of readdirSync(statsDir)) {
      if (!file.endsWith('.json')) continue
      try {
        const raw = JSON.parse(readFileSync(join(statsDir, file), 'utf8')) as {
          stats?: { 'minecraft:custom'?: Record<string, number> }
        }
        const custom = raw.stats?.['minecraft:custom']
        const play = custom?.['minecraft:play_time'] ?? custom?.['minecraft:play_one_minute']
        if (typeof play === 'number' && Number.isFinite(play) && play > 0) ticks += play
      } catch {
        /* ignore */
      }
    }
  } catch {
    return ticks
  }
  return ticks
}

export function readInstancePlayHours(instanceRoot: string): number {
  const saves = join(instanceRoot, 'saves')
  if (!existsSync(saves)) return 0
  let ticks = 0
  try {
    for (const name of readdirSync(saves)) {
      const worldPath = join(saves, name)
      if (!existsSync(join(worldPath, 'level.dat'))) continue
      ticks += readWorldPlayTicks(worldPath)
    }
  } catch {
    return 0
  }
  return ticks / TICKS_PER_HOUR
}

export function listModpackPlayHours(
  getInstanceRoot: (id: ModpackId) => string
): Record<string, number> {
  const activity = getModpackActivityMap()
  const out: Record<string, number> = {}
  for (const spec of MODPACKS) {
    const root = getInstanceRoot(spec.id)
    const fromWorlds = existsSync(join(root, '.solea-installed.json')) ? readInstancePlayHours(root) : 0
    const played = modpackPlayIsCurrent(root, activity[spec.id]?.lastPlayAt)
    const fromSessions = played ? (activity[spec.id]?.playSeconds ?? 0) / 3600 : 0
    const hours = Math.max(fromWorlds, fromSessions)
    if (hours > 0) out[spec.id] = Math.round(hours * 100) / 100
  }
  return out
}
