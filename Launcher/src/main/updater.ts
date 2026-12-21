import { createRequire } from 'module'
import { app, BrowserWindow } from 'electron'
import { loadSettings } from './settings.js'
import { showNativeNotification } from './notifications.js'

/** electron-updater est CJS : pas d’import ESM nommé fiable dans le bundle main. */
const requireUpdater = createRequire(import.meta.url)
const { autoUpdater } = requireUpdater('electron-updater') as {
  autoUpdater: import('electron-updater').AppUpdater
}

let started = false

/**
 * Mises à jour via electron-updater + GitHub Releases (voir `build.publish` et `repository` dans package.json).
 * Les builds publiées incluent `latest.yml` ; le client vérifie les SHA-512 avant d’appliquer la mise à jour.
 */
export function setupAutoUpdater(mainWindow: BrowserWindow | null, channel: 'stable' | 'beta'): void {
  if (!app.isPackaged || started) return
  started = true

  autoUpdater.autoDownload = false
  autoUpdater.allowPrerelease = channel === 'beta'
  autoUpdater.channel = channel === 'beta' ? 'beta' : 'latest'

  const wc = mainWindow?.webContents
  autoUpdater.on('update-available', (info) => {
    wc?.send('updater:available', { version: info.version, releaseNotes: info.releaseNotes })
    const st = loadSettings()
    if (st.nativeNotifications) {
      showNativeNotification(
        st.uiLanguage === 'fr' ? 'Mise à jour Solea Pixel' : 'Solea Pixel update',
        st.uiLanguage === 'fr'
          ? `Version ${info.version} disponible.`
          : `Version ${info.version} is available.`
      )
    }
  })
  autoUpdater.on('update-not-available', () => {
    wc?.send('updater:not-available')
  })
  autoUpdater.on('update-downloaded', () => {
    wc?.send('updater:downloaded')
  })
  let lastErrorAt = 0
  const reportError = (rawInput: string) => {
    const now = Date.now()
    if (now - lastErrorAt < 4000) return
    lastErrorAt = now
    const raw = rawInput.trim() || 'Update check failed'
    // GitHub « latest » parfois une rebuild mac sans latest.yml → 404 illisible pour l’utilisateur.
    const missingYml = /cannot find [`']?latest\.yml[`']?/i.test(raw) || /latest\.yml.*404/i.test(raw)
    const msg = missingYml
      ? 'Update feed incomplete on GitHub Latest (missing latest.yml). Publish the newest Windows release as Latest, or try again later.'
      : raw
    wc?.send('updater:error', msg)
  }

  autoUpdater.on('error', (err) => {
    reportError(err?.message ? String(err.message) : 'Update check failed')
  })

  setTimeout(() => {
    void autoUpdater.checkForUpdates().catch((err: unknown) => {
      // electron-updater émet déjà « error » avec le détail ; le catch ne doit pas empiler un 2e toast.
      if (Date.now() - lastErrorAt < 4000) return
      const raw = err instanceof Error ? err.message : 'checkForUpdates failed'
      reportError(raw)
    })
  }, 8000)
}

/** @returns false si l’app n’est pas packagée (pas d’auto-update en dev). */
export function checkForUpdatesManual(): boolean {
  if (!app.isPackaged) return false
  void autoUpdater.checkForUpdates()
  return true
}

export function quitAndInstall(): void {
  autoUpdater.quitAndInstall(false, true)
}

export async function downloadUpdate(): Promise<void> {
  await autoUpdater.downloadUpdate()
}
