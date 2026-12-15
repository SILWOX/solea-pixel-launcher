/** PORTAL UI — musique d’ambiance (boucle). Désactivée par défaut. */
import portalUiUrl from '../assets/sounds/portalui.mp3?url'

const STORAGE_KEY = 'solea.portalAmbientMusic'

export type PortalAmbientPrefs = {
  /** false par défaut */
  enabled: boolean
  /** 0–1 — volume doux par défaut */
  volume: number
}

const DEFAULT_PREFS: PortalAmbientPrefs = {
  enabled: false,
  volume: 0.05
}

let audio: HTMLAudioElement | null = null
let prefs: PortalAmbientPrefs = loadPrefs()
/** Pause temporaire pendant un lancement / jeu (sans changer le On/Off). */
let suspendedByGame = false
const listeners = new Set<(p: PortalAmbientPrefs) => void>()

function loadPrefs(): PortalAmbientPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw) as Partial<PortalAmbientPrefs>
    const rawVol = typeof parsed.volume === 'number' ? parsed.volume : DEFAULT_PREFS.volume
    // Ancien défaut 28 % → 5 %
    const volume = clampVol(Math.abs(rawVol - 0.28) < 0.0001 ? DEFAULT_PREFS.volume : rawVol)
    return {
      enabled: Boolean(parsed.enabled),
      volume
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

function clampVol(v: number): number {
  if (!Number.isFinite(v)) return DEFAULT_PREFS.volume
  return Math.max(0, Math.min(1, v))
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    /* ignore */
  }
}

function notify(): void {
  for (const fn of listeners) fn({ ...prefs })
}

function ensureAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(portalUiUrl)
    audio.loop = true
    audio.preload = 'auto'
  }
  audio.volume = prefs.volume
  return audio
}

async function syncPlayback(): Promise<void> {
  const a = ensureAudio()
  a.volume = prefs.volume
  if (!prefs.enabled || prefs.volume <= 0.001 || suspendedByGame) {
    a.pause()
    return
  }
  try {
    await a.play()
  } catch {
    /* autoplay / user gesture — reste off jusqu’à nouvel essai */
  }
}

export function getPortalAmbientPrefs(): PortalAmbientPrefs {
  return { ...prefs }
}

export function subscribePortalAmbient(fn: (p: PortalAmbientPrefs) => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function setPortalAmbientEnabled(enabled: boolean): void {
  prefs = { ...prefs, enabled: Boolean(enabled) }
  persist()
  notify()
  void syncPlayback()
}

export function setPortalAmbientVolume(volume: number): void {
  prefs = { ...prefs, volume: clampVol(volume) }
  persist()
  if (audio) audio.volume = prefs.volume
  notify()
  void syncPlayback()
}

/** Relance si déjà activée (après focus / gesture). */
export function resumePortalAmbientIfEnabled(): void {
  if (prefs.enabled && !suspendedByGame) void syncPlayback()
}

/** Met en pause pendant le lancement / Minecraft ; reprend si la musique est On. */
export function setPortalAmbientSuspendedByGame(suspended: boolean): void {
  if (suspendedByGame === suspended) return
  suspendedByGame = suspended
  void syncPlayback()
}
