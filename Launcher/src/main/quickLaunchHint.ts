import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { gunzipSync } from 'zlib'

export type QuickLaunchHintKind = 'world' | 'server' | 'instance'

export type QuickLaunchHint = {
  kind: QuickLaunchHintKind
  /** Short display string (world folder name, server address, or pack name). */
  label: string
}

function looksLikePlainServerHint(s: string): boolean {
  const t = s.trim()
  if (t.length < 2 || t.length > 120) return false
  if (/^[A-Za-z0-9+/=_-]{32,}$/.test(t)) return false
  return /[\w.-]+\.[a-z]{2,}/i.test(t) || /:\d+$/.test(t) || /^localhost$/i.test(t) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?$/.test(t)
}

function readLastServerPlain(instanceRoot: string): string | null {
  const optionsPath = join(instanceRoot, 'options.txt')
  if (!existsSync(optionsPath)) return null
  try {
    const text = readFileSync(optionsPath, 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^lastServer\s*:\s*(.*)$/i)
      if (!m) continue
      const v = m[1].trim()
      if (v && looksLikePlainServerHint(v)) return v.length > 56 ? `${v.slice(0, 53)}…` : v
    }
  } catch {
    /* ignore */
  }
  return null
}

export type WorldPlayStamp = { folder: string; name: string; mtimeMs: number }

function readLevelName(worldPath: string, folder: string): string {
  const p = join(worldPath, 'level.dat')
  if (!existsSync(p)) return folder
  try {
    const raw = readFileSync(p)
    const buf = raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw
    const needle = Buffer.from('LevelName', 'utf8')
    const idx = buf.indexOf(needle)
    if (idx < 3) return folder
    if (buf[idx - 3] !== 8 || buf.readUInt16BE(idx - 2) !== needle.length) return folder
    const payloadAt = idx + needle.length
    if (payloadAt + 2 > buf.length) return folder
    const len = buf.readUInt16BE(payloadAt)
    if (len < 1 || len > 64 || payloadAt + 2 + len > buf.length) return folder
    const name = buf.subarray(payloadAt + 2, payloadAt + 2 + len).toString('utf8').trim()
    return name || folder
  } catch {
    return folder
  }
}

function stampMtime(worldPath: string): number {
  let mtime = 0
  for (const file of ['level.dat', 'session.lock', 'level.dat_old']) {
    const p = join(worldPath, file)
    if (!existsSync(p)) continue
    try {
      mtime = Math.max(mtime, statSync(p).mtimeMs)
    } catch {
      /* ignore */
    }
  }
  return mtime
}

export function listWorldPlayStamps(savesDir: string): WorldPlayStamp[] {
  const out: WorldPlayStamp[] = []
  try {
    for (const folder of readdirSync(savesDir)) {
      const worldPath = join(savesDir, folder)
      let st: ReturnType<typeof statSync>
      try {
        st = statSync(worldPath)
      } catch {
        continue
      }
      if (!st.isDirectory()) continue
      if (!existsSync(join(worldPath, 'level.dat'))) continue
      out.push({
        folder,
        name: readLevelName(worldPath, folder),
        mtimeMs: stampMtime(worldPath)
      })
    }
  } catch {
    return []
  }
  return out
}

function findNewestWorldName(savesDir: string): string | null {
  const stamps = listWorldPlayStamps(savesDir)
  if (stamps.length === 0) return null
  let best = stamps[0]!
  for (const s of stamps) {
    if (s.mtimeMs > best.mtimeMs) best = s
  }
  return best.name
}

export function readLastServerHint(instanceRoot: string): string | null {
  return readLastServerPlain(instanceRoot)
}

/**
 * Heuristic “last session” label: newest single-player world name, else plain last server from options, else pack name.
 */
export function getQuickLaunchHint(instanceRoot: string, modpackDisplayName: string): QuickLaunchHint {
  const saves = join(instanceRoot, 'saves')
  if (existsSync(saves)) {
    const w = findNewestWorldName(saves)
    if (w) {
      const short = w.length > 36 ? `${w.slice(0, 33)}…` : w
      return { kind: 'world', label: short }
    }
  }
  const srv = readLastServerPlain(instanceRoot)
  if (srv) return { kind: 'server', label: srv }
  const dn = modpackDisplayName.length > 40 ? `${modpackDisplayName.slice(0, 37)}…` : modpackDisplayName
  return { kind: 'instance', label: dn }
}
