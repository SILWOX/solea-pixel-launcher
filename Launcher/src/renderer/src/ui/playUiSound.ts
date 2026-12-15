/** PORTAL UI | Solea Pixel Launcher. */
import installPopUrl from '../assets/sounds/mixkit-message-pop-alert-2354.mp3?url'
import launchPopUrl from '../assets/sounds/mixkit-long-pop-2358.wav?url'
import ctaClickUrl from '../assets/sounds/soleaclickbutton.mp3?url'
import backButtonUrl from '../assets/sounds/backbutton.mp3?url'

export type UiSoundKind = 'install' | 'launch' | 'click' | 'back'

export type UiSoundPrefs = {
  master: boolean
  reduceMotion: boolean
  /** 0–1, multiplicateur du volume de base */
  volume: number
  onInstall: boolean
  onLaunch: boolean
}

/**
 * Sons Mixkit / Solea (fichiers locaux).
 * - launch : appui Jouer (lancement jeu), ou son perso `~/Downloads/clickplay.wav` si présent
 * - install : fin d’install / mise à jour
 * - click : CTAs PORTAL entourés (JOUER hub/carousel, INSTALLER pack)
 * - back : boutons / flèches retour (respecte Sons d’interface + volume)
 */
export async function playUiSound(kind: UiSoundKind, prefs: UiSoundPrefs): Promise<void> {
  if (prefs.reduceMotion) return
  if (kind === 'install' && !prefs.onInstall) return
  if (kind === 'launch' && !prefs.onLaunch) return
  if (kind === 'click' && !prefs.onLaunch) return
  if (kind === 'back' && !prefs.master) return

  if (kind === 'launch') {
    try {
      const r = await window.solea.getCustomLaunchSoundDataUrl()
      if (r.ok) {
        const base = 0.38
        const vol = base * Math.max(0, Math.min(1, prefs.volume))
        if (vol <= 0) return
        const a = new Audio(r.dataUrl)
        a.volume = vol
        await a.play().catch(() => {})
        return
      }
    } catch {
      /* fallback default */
    }
  }

  if (!prefs.master) return

  const src =
    kind === 'back'
      ? backButtonUrl
      : kind === 'click'
        ? ctaClickUrl
        : kind === 'launch'
          ? launchPopUrl
          : installPopUrl
  /** back / click (JOUER) : un cran plus bas pour rester discrets */
  const base = kind === 'back' ? 0.14 : kind === 'click' ? 0.34 : kind === 'launch' ? 0.38 : 0.44
  const vol = base * Math.max(0, Math.min(1, prefs.volume))
  if (vol <= 0) return

  try {
    const a = new Audio(src)
    a.volume = vol
    await a.play().catch(() => {})
  } catch {
    /* ignore */
  }
}
