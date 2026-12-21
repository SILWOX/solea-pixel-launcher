/** PORTAL UI 26.1 | Solea Pixel Launcher (proprietary interface layer). */
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import type {
  LauncherSettingsUI,
  ModpackActionInfoRow,
  ModpackGameProfileUI,
  ReinstallPreserveOptions,
  SkinViewerAnimation,
  UiTheme
} from './launcherTypes'
import logoUrl from './assets/branding/logo.png?url'
import socialYoutubeUrl from './assets/social/youtube.svg?url'
import socialXUrl from './assets/social/x.svg?url'
import socialDiscordUrl from './assets/social/discord.svg?url'
import socialModrinthUrl from './assets/social/modrinth.svg?url'
import socialBmcUrl from './assets/social/buymeacoffee.svg?url'
import cobblestudioLogoUrl from './assets/brands/cobblestudio.jpg?url'
import homeMinecraftWallpaperUrl from './assets/branding/home-minecraft-wallpaper.png?url'
import bootSplashUrl from './assets/branding/boot-splash.png?url'
import loginWallpaperUrl from './assets/branding/login-wallpaper.png?url'
import soleaLoginLogoUrl from './assets/branding/solea-pixel-login-logo.png?url'
import './App.css'
import './liquidGlass.css'
import './settingsPortal.css'
import './portalChrome.css'
import './login-v3.css'
import './portalV1-refonte.css'
import { MODPACK_THEME, MODPACK_HOME_LEAD_KEY, isModpackId, type ModpackIdUi } from './modpackTheme'
import { pickModpackSuggestions } from './modpackSuggestions'
import { useShellViewTransition } from './useShellViewTransition'
import { AccountSkinViewer } from './AccountSkinViewer'
import { AccountCapeModal } from './AccountCapeModal'
import { SkinFaceThumb } from './SkinTextureThumbs'
import { PackMaintConfirmModal } from './PackMaintConfirmModal'
import { InstancePathChangeModal } from './InstancePathChangeModal'
import { SettingsUnsavedModal } from './SettingsUnsavedModal'
import {
  buildUnsavedSettingsSections,
  cloneLauncherSettings,
  isLauncherSettingsDirty
} from './settingsUnsavedDiff'
import { ModpackUpdatesModal } from './ModpackUpdatesModal'
import { LoginInfoModal } from './LoginInfoModal'
import { CacheClearConfirmModal, type CacheClearKind } from './CacheClearConfirmModal'
import { MemoryClearConfirmModal } from './MemoryClearConfirmModal'
import { CreditsModal } from './CreditsModal'
import { applyAppearanceSettings, subscribeSystemTheme } from './appearance'
import { isLegacyOrangeAccent } from '../../shared/soleaBrandColors.js'
import { useI18n, type TFunction } from './i18n/I18nContext'
import { LauncherSelect, type LauncherSelectEntry } from './ui/LauncherSelect'
import { MemoryRamSlider } from './MemoryRamSlider'
import { allocGbToMinMaxStrings, ramStringToGb } from './memoryRam'
import { useToast } from './ui/ToastContext'
import { playUiSound, type UiSoundPrefs } from './ui/playUiSound'
import { setPortalAmbientSuspendedByGame } from './ui/portalAmbientMusic'
import { useFocusTrap } from './a11y/useFocusTrap'
import { LAUNCHER_CHANGELOG, type LauncherChangelogEntry } from './launcherChangelog'
import { debounce } from './debounce'
import {
  SettingsGlossaryTrigger,
  type SettingsGlossaryKey
} from './settingsGlossary'
import {
  acceleratorMatches,
  formatAcceleratorForDisplay,
  keyboardEventToAcceleratorString
} from './keyboardAccelerator'
import { LAUNCHER_VERSION_LABEL as LAUNCHER_VERSION_DISPLAY } from './launcherVersionLabel'
import {
  consumeWarmupPending,
  peekWarmupPending,
  setWarmupPending
} from './launchWarmupSession'
import {
  PortalChrome,
  PortalHome,
  PortalCarousel,
  PortalPackPage,
  PortalHub,
  PortalPackSettingsModal,
  PortalDownloadsModal,
  PortalInstallOverlay,
  PortalFakeSetupWizard,
  type PortalDownloadJob,
  type PortalDownloadRecent
} from './portal'
import { filterPacksBySearch } from './portal/packSearch'

const DOWNLOAD_RECENT_KEY = 'solea.portal.downloadRecent'
const DOWNLOAD_RECENT_CLEARED_KEY = 'solea.portal.downloadRecentClearedAt'

function loadDownloadRecent(): PortalDownloadRecent[] {
  try {
    const raw = localStorage.getItem(DOWNLOAD_RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as PortalDownloadRecent[]
    return Array.isArray(parsed) ? parsed.slice(0, 20) : []
  } catch {
    return []
  }
}

function loadDownloadRecentClearedAt(): number {
  try {
    const raw = localStorage.getItem(DOWNLOAD_RECENT_CLEARED_KEY)
    if (!raw) return 0
    const n = Number(raw)
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

const ScreenshotsViewLazy = lazy(() =>
  import('./ScreenshotsView').then((m) => ({ default: m.ScreenshotsView }))
)

type ThemeRow = { kind: 'group'; labelKey: string } | { kind: 'opt'; value: UiTheme; labelKey: string }

const THEME_ROWS: ThemeRow[] = [
  { kind: 'group', labelKey: 'settings.themeGroupGeneral' },
  { kind: 'opt', value: 'system', labelKey: 'settings.themeSystem' },
  { kind: 'opt', value: 'light', labelKey: 'settings.themeLight' },
  { kind: 'opt', value: 'dark', labelKey: 'settings.themeDark' },
  { kind: 'group', labelKey: 'settings.themeGroupStudio' },
  { kind: 'opt', value: 'amber', labelKey: 'settings.themeAmber' },
  { kind: 'opt', value: 'solea_pixel', labelKey: 'settings.themeSoleaPixelLegacy' },
  { kind: 'opt', value: 'midnight', labelKey: 'settings.themeMidnight' },
  { kind: 'opt', value: 'high_contrast', labelKey: 'settings.themeHighContrast' },
  { kind: 'group', labelKey: 'settings.themeGroupWorlds' },
  { kind: 'opt', value: 'forest', labelKey: 'settings.themeForest' },
  { kind: 'opt', value: 'nether', labelKey: 'settings.themeNether' },
  { kind: 'opt', value: 'end', labelKey: 'settings.themeEnd' },
  { kind: 'opt', value: 'ocean', labelKey: 'settings.themeOcean' },
  { kind: 'group', labelKey: 'settings.themeGroupStyle' },
  { kind: 'opt', value: 'paper', labelKey: 'settings.themePaper' },
  { kind: 'opt', value: 'monochrome', labelKey: 'settings.themeMonochrome' },
  { kind: 'opt', value: 'solarized', labelKey: 'settings.themeSolarized' }
]

const KNOWN_UI_THEMES = new Set<string>(
  THEME_ROWS.filter((r): r is Extract<ThemeRow, { kind: 'opt' }> => r.kind === 'opt').map((r) => r.value)
)

function themeSelectEntries(t: (key: string) => string): LauncherSelectEntry[] {
  return THEME_ROWS.map((row) =>
    row.kind === 'group'
      ? { type: 'group' as const, label: t(row.labelKey) }
      : { value: row.value, label: t(row.labelKey) }
  )
}

function coerceUiThemeForIpc(v: unknown): UiTheme {
  if (typeof v !== 'string') return 'dark'
  const t = v.trim().normalize('NFKC')
  if (t === 'high-contrast') return 'high_contrast'
  return KNOWN_UI_THEMES.has(t) ? (t as UiTheme) : 'dark'
}

const LOGO = logoUrl
/** Fond écran Microsoft + hub Accueil & actus (même artwork, centré / cover). */
const LOGIN_WALLPAPER = homeMinecraftWallpaperUrl
const NEWS_WALLPAPER = homeMinecraftWallpaperUrl

/** 5 clics rapides sur l’icône Paramètres ouvrent la fenêtre debug (développeur). */
const SETTINGS_DEBUG_TAPS = 5
/** Fenêtre de temps pour enchaîner les clics (sidebar + logo orange Paramètres). */
const SETTINGS_DEBUG_WINDOW_MS = 3200

/** Options du sélecteur d’animation (aperçu skin / cape) — libellés via i18n `labelKey`. */
const SKIN_ANIM_UI_OPTIONS: { value: SkinViewerAnimation; labelKey: string }[] = [
  { value: 'none', labelKey: 'settings.skinAnimNone' },
  { value: 'idle', labelKey: 'settings.skinAnimIdle' },
  { value: 'walk', labelKey: 'settings.skinAnimWalk' },
  { value: 'run', labelKey: 'settings.skinAnimRun' },
  { value: 'fly', labelKey: 'settings.skinAnimFly' },
  { value: 'wave', labelKey: 'settings.skinAnimWaveRight' },
  { value: 'wave_left', labelKey: 'settings.skinAnimWaveLeft' },
  { value: 'crouch', labelKey: 'settings.skinAnimCrouch' },
  { value: 'hit', labelKey: 'settings.skinAnimHit' }
]

/** Fichiers factices pour la barre de progression (mode test — aucun téléchargement réel). */
const FAKE_INSTALL_DEBUG_FILES = [
  'mods/ferritecore-6.0.1-forge.jar',
  'mods/fabric-api-0.92.0+1.20.1.jar',
  'mods/geckolib-forge-1.20.1.jar',
  'resourcepacks/enhanced_packs.zip',
  'config/defaultoptions-common.toml'
] as const

/** Titre sur deux lignes (maquette) : coupe équilibrée pour les noms longs. */
function normalizeModpackDisplayName(id: string | null | undefined, displayName: string | null | undefined): string {
  if ((id ?? '').toLowerCase() === 'aeloria') return 'Better MC'
  if ((id ?? '').toLowerCase() === 'solea-optimised') return 'SOLEA OPTIMISED'
  if ((id ?? '').toLowerCase() === 'bloodalypse') return 'BLOODALYPSE'
  if ((id ?? '').toLowerCase() === 'earthmc') return 'EarthMC'
  return displayName ?? ''
}

/** Tête joueur : data URL via le processus principal (les <img https://…> échouent souvent dans Electron). */

/**
 * Une texture haute résolution par joueur : si on mettait en cache la première requête (ex. 28px),
 * l’agrandissement en 112px floutait tout. On demande toujours au moins 160px au service.
 */
const SKIN_HEAD_FETCH_PX = 256
const skinHeadCache = new Map<string, string>()
const SKIN_HEAD_CACHE_CAP = 48

function skinHeadCacheSet(uuid: string, dataUrl: string) {
  if (skinHeadCache.size >= SKIN_HEAD_CACHE_CAP) {
    const oldest = skinHeadCache.keys().next().value
    if (oldest !== undefined) skinHeadCache.delete(oldest)
  }
  skinHeadCache.set(uuid, dataUrl)
}

function SkinHead({
  uuid,
  sizePx: _displaySizeHint,
  className,
  offline
}: {
  uuid: string | undefined | null
  /** Conservé pour l’API ; la résolution réseau est fixe (évite cache basse déf). */
  sizePx: number
  className?: string
  /** Profil hors ligne : pas d’aperçu skin (placeholder neutre). */
  offline?: boolean
}) {
  void _displaySizeHint
  const [src, setSrc] = useState<string>(LOGO)

  useEffect(() => {
    if (offline) {
      setSrc(LOGO)
      return
    }
    if (!uuid?.trim()) {
      setSrc(LOGO)
      return
    }
    const id = uuid.trim()
    const hit = skinHeadCache.get(id)
    if (hit) {
      setSrc(hit)
      return
    }
    let cancelled = false
    void window.solea.getSkinHead(id, SKIN_HEAD_FETCH_PX).then((dataUrl) => {
      if (cancelled) return
      const next = dataUrl ?? LOGO
      skinHeadCacheSet(id, next)
      setSrc(next)
    })
    return () => {
      cancelled = true
    }
  }, [uuid, offline])

  const cls = className ? `mc-face-img ${className}` : 'mc-face-img'
  return <img src={src} alt="" className={cls} />
}

type SkinPresetsStateUi = {
  activePresetId: string | null
  presets: {
    id: string
    name: string
    model: 'slim' | 'default'
    thumbDataUrl: string
  }[]
}

function SkinAccountPreview({
  uuid,
  refreshKey,
  playerName,
  viewerBackground,
  skinAnim,
  reduceMotion,
  onRefresh,
  onSkinAnimationChange
}: {
  uuid: string
  refreshKey: number
  playerName: string
  viewerBackground: string
  skinAnim: SkinViewerAnimation
  reduceMotion: boolean
  onRefresh: () => void
  onSkinAnimationChange: (v: SkinViewerAnimation) => void
}) {
  const { t } = useI18n()
  const { pushToast } = useToast()
  const importDialogRef = useRef<HTMLDivElement>(null)
  const importPresetNameRef = useRef<HTMLInputElement>(null)
  const [importOpen, setImportOpen] = useState(false)

  useFocusTrap(importOpen, importDialogRef, {
    initialFocusRef: importPresetNameRef,
    onEscape: () => setImportOpen(false)
  })
  const [preview, setPreview] = useState<{
    source: 'local' | 'remote'
    dataUrl: string
    model: 'slim' | 'default' | 'auto-detect'
    capeDataUrl: string | null
  } | null>(null)
  const [presetsState, setPresetsState] = useState<SkinPresetsStateUi | null>(null)
  const [capeModalOpen, setCapeModalOpen] = useState(false)
  const [importModel, setImportModel] = useState<'default' | 'slim'>('default')
  const [importName, setImportName] = useState('')
  const [loadingPreview, setLoadingPreview] = useState(true)

  useEffect(() => {
    if (!uuid.trim()) {
      setPreview(null)
      setPresetsState(null)
      setLoadingPreview(false)
      return
    }
    setLoadingPreview(true)
    let cancelled = false
    void Promise.all([
      window.solea.getSkinPreview(uuid.trim()),
      window.solea.getSkinPresetsState(uuid.trim())
    ]).then(([p, s]) => {
      if (cancelled) return
      setPreview(p)
      setPresetsState(s ?? { activePresetId: null, presets: [] })
      setLoadingPreview(false)
    })
    return () => {
      cancelled = true
    }
  }, [uuid, refreshKey])

  const activePreset =
    presetsState?.activePresetId &&
    presetsState.presets.find((pr) => pr.id === presetsState.activePresetId)

  const selectMojang = () => {
    void window.solea.setActiveSkinPreset(uuid, null).then((r) => {
      if (!r.ok) {
        pushToast(r.error, 'error')
        return
      }
      onRefresh()
      if (r.skinSyncError) {
        pushToast(t('skins.syncMojang', { error: r.skinSyncError }), 'error')
      }
    })
  }

  const selectPreset = (presetId: string) => {
    void window.solea.setActiveSkinPreset(uuid, presetId).then((r) => {
      if (!r.ok) {
        pushToast(r.error, 'error')
        return
      }
      onRefresh()
      if (r.skinSyncError) {
        pushToast(t('skins.syncUpload', { error: r.skinSyncError }), 'error')
      }
    })
  }

  const deletePresetTile = (presetId: string, label: string) => {
    if (!window.confirm(t('skins.deleteConfirm', { name: label }))) return
    void window.solea.deleteSkinPreset(uuid, presetId).then((r) => {
      if (!r.ok) return
      pushToast(t('skins.feedbackDeleted'), 'success')
      onRefresh()
      if (r.skinSyncError) {
        pushToast(t('skins.syncAfterDelete', { error: r.skinSyncError }), 'error')
      }
    })
  }

  const runImportPreset = () => {
    void window.solea.importSkinPreset(importModel, importName.trim()).then((r) => {
      setImportOpen(false)
      setImportName('')
      if (!r.ok) {
        if (r.error !== 'Annulé.') pushToast(r.error, 'error')
        return
      }
      pushToast(
        r.skinSyncError ? t('skins.syncImportFail', { error: r.skinSyncError }) : t('skins.syncImportOk'),
        r.skinSyncError ? 'error' : 'success',
        8000
      )
      onRefresh()
    })
  }

  const setActivePresetModel = (model: 'slim' | 'default') => {
    if (!presetsState?.activePresetId) return
    void window.solea
      .updateSkinPresetModel(uuid, presetsState.activePresetId, model)
      .then((r) => {
        if (!r.ok) {
          pushToast(r.error, 'error')
          return
        }
        onRefresh()
        if (r.skinSyncError) {
          pushToast(t('skins.syncModel', { error: r.skinSyncError }), 'error')
        }
      })
  }

  const mojangActive = presetsState ? presetsState.activePresetId === null : true

  return (
    <>
      <div className="account-skins-modrinth">
        <section className="account-portal-card account-portal-card--preview" aria-labelledby="account-preview-title">
          <header className="account-portal-card-head">
            <p className="account-portal-eyebrow">{t('skins.sectionPreviewEyebrow')}</p>
            <h3 id="account-preview-title" className="account-portal-card-title">
              {t('skins.sectionPreviewTitle')}
            </h3>
            <p className="account-portal-card-desc">{t('skins.sectionPreviewDesc')}</p>
          </header>
          <div className="account-viewer-column">
            <label className="account-skin-anim-field">
              <span className="account-skin-anim-label">{t('settings.skinAnim')}</span>
              <LauncherSelect
                value={skinAnim}
                onChange={(v) => onSkinAnimationChange(v as SkinViewerAnimation)}
                options={SKIN_ANIM_UI_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
              />
            </label>
            <div className="account-viewer-inner">
              {loadingPreview ? (
                <div
                  className={`account-viewer-skeleton ${reduceMotion ? 'account-viewer-skeleton--static' : ''}`}
                  aria-hidden
                />
              ) : (
                <AccountSkinViewer
                  skinDataUrl={preview?.dataUrl ?? null}
                  model={preview?.model ?? 'auto-detect'}
                  capeDataUrl={preview?.capeDataUrl ?? null}
                  playerName={playerName}
                  viewerBackground={viewerBackground}
                  animation={skinAnim}
                  reduceMotion={reduceMotion}
                  viewAngle="front"
                />
              )}
            </div>
            <div className="account-viewer-footer">
              <p className="account-viewer-hint">{t('skins.hint')}</p>
              <p className="account-skin-caption account-skin-caption-under">
                {preview?.source === 'local'
                  ? t('skins.captionLocal')
                  : preview
                    ? t('skins.captionRemote')
                    : null}
              </p>
            </div>
          </div>
        </section>

        <div className="account-skins-side">
          <aside className="account-portal-card account-portal-card--library" aria-labelledby="account-library-title">
            <header className="account-portal-card-head account-portal-card-head--compact">
              <div className="account-skins-sidebar-head">
                <p className="account-portal-eyebrow">{t('skins.sectionLibraryEyebrow')}</p>
                <div className="account-library-title-row">
                  <h3 id="account-library-title" className="account-portal-card-title account-portal-card-title--sm">
                    {t('skins.title')}
                  </h3>
                  <span className="account-skins-beta">{t('skins.beta')}</span>
                </div>
              </div>
              <p className="account-portal-card-desc">{t('skins.sub')}</p>
            </header>
            {loadingPreview ? (
              <div
                className={`account-skin-tiles account-skin-tiles-skeleton ${reduceMotion ? 'account-skin-tiles-skeleton--static' : ''}`}
                aria-busy="true"
                aria-label={t('skins.loadingPresets')}
              >
                <div className="account-skin-tile-skeleton" />
                <div className="account-skin-tile-skeleton" />
                <div className="account-skin-tile-skeleton" />
                <div className="account-skin-tile-skeleton" />
              </div>
            ) : (
              <div className="account-skin-tiles">
                <button
                  type="button"
                  className="account-skin-tile account-skin-tile-add"
                  onClick={() => setImportOpen(true)}
                >
                  <span className="account-skin-tile-plus" aria-hidden>
                    +
                  </span>
                  <span className="account-skin-tile-add-label">{t('skins.add')}</span>
                </button>
                <button
                  type="button"
                  className={`account-skin-tile account-skin-tile-thumb ${mojangActive ? 'account-skin-tile-active' : ''}`}
                  onClick={() => selectMojang()}
                  title={t('skins.mojangTitle')}
                >
                  {preview ? (
                    <SkinFaceThumb src={preview.dataUrl} className="account-skin-tile-img account-skin-tile-img--face" />
                  ) : (
                    <span className="account-skin-tile-mojang-ico" aria-hidden>
                      ☁
                    </span>
                  )}
                  <span className="account-skin-tile-label">{t('skins.mojang')}</span>
                </button>
                {presetsState?.presets.map((pr) => (
                  <div
                    key={pr.id}
                    className={`account-skin-tile-wrap ${presetsState.activePresetId === pr.id ? 'is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className={`account-skin-tile account-skin-tile-thumb ${
                        presetsState.activePresetId === pr.id ? 'account-skin-tile-active' : ''
                      }`}
                      onClick={() => selectPreset(pr.id)}
                      title={pr.name}
                    >
                      <SkinFaceThumb
                        src={pr.thumbDataUrl}
                        className="account-skin-tile-img account-skin-tile-img--face"
                      />
                      <span className="account-skin-tile-label">{pr.name}</span>
                    </button>
                    <button
                      type="button"
                      className="account-skin-tile-delete"
                      title={t('skins.deletePreset')}
                      aria-label={`${t('skins.deletePreset')} ${pr.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        deletePresetTile(pr.id, pr.name)
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {presetsState && presetsState.activePresetId !== null ? (
              <div className="account-preset-model-toggle">
                <span className="account-preset-model-label">{t('skins.modelArms')}</span>
                <div className="account-segment">
                  <button
                    type="button"
                    className={activePreset?.model === 'default' ? 'on' : ''}
                    onClick={() => setActivePresetModel('default')}
                  >
                    {t('skins.steve')}
                  </button>
                  <button
                    type="button"
                    className={activePreset?.model === 'slim' ? 'on' : ''}
                    onClick={() => setActivePresetModel('slim')}
                  >
                    {t('skins.alex')}
                  </button>
                </div>
              </div>
            ) : null}
          </aside>

          <aside className="account-portal-card account-portal-card--cape" aria-labelledby="account-cape-title">
            <header className="account-portal-card-head account-portal-card-head--compact">
              <p className="account-portal-eyebrow">{t('skins.sectionCapeEyebrow')}</p>
              <h3 id="account-cape-title" className="account-portal-card-title account-portal-card-title--sm">
                {t('skins.cape')}
              </h3>
              <p className="account-portal-card-desc">{t('skins.capeLead')}</p>
            </header>
            <div className="account-cape-preview">
              {loadingPreview ? (
                <div className="account-cape-preview-skeleton" aria-hidden />
              ) : (
                <AccountSkinViewer
                  skinDataUrl={preview?.dataUrl ?? null}
                  model={preview?.model ?? 'auto-detect'}
                  capeDataUrl={preview?.capeDataUrl ?? null}
                  playerName=""
                  viewerBackground={viewerBackground}
                  animation="none"
                  reduceMotion
                  viewAngle="back"
                  enableControls={false}
                />
              )}
            </div>
            <button type="button" className="btn-save account-cape-open-btn" onClick={() => setCapeModalOpen(true)}>
              {t('skins.changeCape')}
            </button>
          </aside>
        </div>
      </div>

      <AccountCapeModal
        open={capeModalOpen}
        onClose={() => setCapeModalOpen(false)}
        playerName={playerName}
        skinDataUrl={preview?.dataUrl ?? null}
        skinModel={preview?.model ?? 'auto-detect'}
        viewerBackground={viewerBackground}
        skinAnim={skinAnim}
        reduceMotion={reduceMotion}
        onApplied={() => {
          pushToast(t('skins.feedbackCape'), 'success')
          onRefresh()
        }}
      />

      {importOpen ? (
        <div
          className="account-modal-backdrop"
          role="presentation"
          onClick={() => setImportOpen(false)}
        >
          <div
            ref={importDialogRef}
            className="account-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-import-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="account-import-title" className="account-modal-title">
              {t('skins.importTitle')}
            </h3>
            <p className="account-modal-lead">{t('skins.importLead')}</p>
            <label className="account-modal-field">
              <span>{t('skins.presetName')}</span>
              <input
                ref={importPresetNameRef}
                type="text"
                value={importName}
                onChange={(e) => setImportName(e.target.value)}
                placeholder={t('skins.presetPlaceholder')}
                maxLength={48}
              />
            </label>
            <div className="account-modal-model">
              <button
                type="button"
                className={importModel === 'default' ? 'active' : ''}
                onClick={() => setImportModel('default')}
              >
                {t('skins.steve')}
              </button>
              <button
                type="button"
                className={importModel === 'slim' ? 'active' : ''}
                onClick={() => setImportModel('slim')}
              >
                {t('skins.alex')}
              </button>
            </div>
            <p className="account-modal-hint">{t('skins.importHint')}</p>
            <div className="account-modal-actions">
              <button type="button" className="btn-muted" onClick={() => setImportOpen(false)}>
                {t('skins.cancel')}
              </button>
              <button type="button" className="btn-save" onClick={() => runImportPreset()}>
                {t('skins.chooseFile')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

function emptyPackProfile(): ModpackGameProfileUI {
  return {
    memoryMin: '2G',
    memoryMax: '6G',
    gameArgs: '',
    screenWidth: 800,
    screenHeight: 600,
    fullscreen: false
  }
}

function serializeLauncherSettingsForIpc(settings: LauncherSettingsUI): LauncherSettingsUI {
  const normProf = (p: ModpackGameProfileUI): ModpackGameProfileUI => ({
    ...p,
    screenWidth: p.screenWidth === null || p.screenWidth === undefined ? null : Number(p.screenWidth),
    screenHeight: p.screenHeight === null || p.screenHeight === undefined ? null : Number(p.screenHeight)
  })
  const modpackProfiles = Object.fromEntries(
    Object.entries(settings.modpackProfiles).map(([id, p]) => [id, normProf(p)])
  ) as LauncherSettingsUI['modpackProfiles']
  const activeId = isModpackId(settings.activeModpackId) ? settings.activeModpackId : 'palamod-recreated'
  const ap = modpackProfiles[activeId] ?? emptyPackProfile()
  const vanillaGameProfile = normProf(settings.vanillaGameProfile ?? emptyPackProfile())
  return {
    ...settings,
    uiTheme: coerceUiThemeForIpc(settings.uiTheme),
    modpackProfiles,
    vanillaGameProfile,
    memoryMin: ap.memoryMin,
    memoryMax: ap.memoryMax,
    gameArgs: ap.gameArgs,
    screenWidth: ap.screenWidth,
    screenHeight: ap.screenHeight,
    fullscreen: ap.fullscreen
  }
}

function emptySettings(): LauncherSettingsUI {
  const packs = emptyPackProfile()
  return {
    memoryMin: '2G',
    memoryMax: '6G',
    jvmArgs: '',
    gameArgs: '',
    downloadThreads: 16,
    networkTimeoutMs: 20000,
    javaPath: '',
    javaVersion: '21',
    screenWidth: 800,
    screenHeight: 600,
    fullscreen: false,
    azureClientId: '',
    afterLaunch: 'keep',
    openGameLogOnInstanceLaunch: false,
    activeModpackId: 'palamod-recreated',
    modpackProfiles: {
      'palamod-recreated': { ...packs },
      'wither-storm': { ...packs },
      'mythic-trials-1': { ...packs },
      'mythic-trials-2': { ...packs },
      aeloria: { ...packs },
      'solea-optimised': { ...packs },
      bloodalypse: { ...packs },
      earthmc: { ...packs }
    },
    uiLanguage: 'en',
    uiTheme: 'dark',
    uiAccentHex: '#FFD54A',
    uiFontScale: 'm',
    uiReduceMotion: false,
    uiCompact: false,
    uiHomeCardVariant: 'studio',
    uiSounds: true,
    uiSoundVolume: 1,
    uiSoundInstall: true,
    uiSoundLaunch: true,
    discordRichPresence: true,
    updateChannel: 'stable',
    skinViewerAnimation: 'none',
    uiShortcutOpenSettings: 'CommandOrControl+Comma',
    uiShortcutGoNews: 'CommandOrControl+Shift+KeyH',
    uiShortcutGoAccount: 'CommandOrControl+Shift+KeyU',
    nativeNotifications: true,
    diagnosticLaunch: false,
    networkSlowDownloads: false,
    uiChromeGlass: false,
    uiLiquidGlass: false,
    uiSettingsShell: 'portal',
    modpackInstanceParentPath: {},
    modpackFollowLatest: {},
    modpackPinnedVersionId: {},
    vanillaGameProfile: { ...packs },
    vanillaHubLastSelectedVersion: null
  }
}

/** Chrome givré et Liquid Glass : jamais les deux à true (aligné sur le process principal). */
function applyExclusiveGlassUi(s: LauncherSettingsUI): LauncherSettingsUI {
  let uiChromeGlass = Boolean(s.uiChromeGlass)
  let uiLiquidGlass = Boolean(s.uiLiquidGlass)
  if (uiLiquidGlass) uiChromeGlass = false
  else if (uiChromeGlass) uiLiquidGlass = false
  return { ...s, uiChromeGlass, uiLiquidGlass }
}

/** Accueil + écran Paramètres partagent le même mode v2 / Legacy (champs disque toujours alignés). */
function normalizeLauncherSettingsUi(s: LauncherSettingsUI): LauncherSettingsUI {
  const legacy = s.uiHomeCardVariant === 'classic' || s.uiSettingsShell === 'legacy'
  const homeVariant = legacy ? 'classic' : 'studio'
  const hubV = s.vanillaHubLastSelectedVersion
  return applyExclusiveGlassUi({
    ...s,
    uiHomeCardVariant: homeVariant,
    uiSettingsShell: legacy ? 'legacy' : 'portal',
    vanillaHubLastSelectedVersion:
      typeof hubV === 'string' ? (hubV.trim() || null) : hubV === null || hubV === undefined ? null : null,
    modpackFollowLatest: s.modpackFollowLatest ?? {},
    modpackPinnedVersionId: s.modpackPinnedVersionId ?? {}
  })
}

/** Valeurs par défaut de l’onglet « Launcher » uniquement (sans profils modpacks ni chemins d’instance). */
function pickLauncherTabDefaultPatch(): Partial<LauncherSettingsUI> {
  const d = emptySettings()
  return {
    afterLaunch: d.afterLaunch,
    openGameLogOnInstanceLaunch: d.openGameLogOnInstanceLaunch,
    downloadThreads: d.downloadThreads,
    networkTimeoutMs: d.networkTimeoutMs,
    azureClientId: d.azureClientId,
    networkSlowDownloads: d.networkSlowDownloads,
    uiLanguage: d.uiLanguage,
    uiTheme: d.uiTheme,
    uiAccentHex: d.uiAccentHex,
    uiFontScale: d.uiFontScale,
    uiReduceMotion: d.uiReduceMotion,
    uiCompact: d.uiCompact,
    uiHomeCardVariant: d.uiHomeCardVariant,
    uiChromeGlass: d.uiChromeGlass,
    uiLiquidGlass: d.uiLiquidGlass,
    uiSettingsShell: d.uiSettingsShell,
    uiSounds: d.uiSounds,
    uiSoundVolume: d.uiSoundVolume,
    uiSoundInstall: d.uiSoundInstall,
    uiSoundLaunch: d.uiSoundLaunch,
    discordRichPresence: d.discordRichPresence,
    updateChannel: d.updateChannel,
    skinViewerAnimation: d.skinViewerAnimation,
    uiShortcutOpenSettings: d.uiShortcutOpenSettings,
    uiShortcutGoNews: d.uiShortcutGoNews,
    uiShortcutGoAccount: d.uiShortcutGoAccount,
    nativeNotifications: d.nativeNotifications,
    diagnosticLaunch: d.diagnosticLaunch
  }
}

function applyLauncherTabDefaults(s: LauncherSettingsUI): LauncherSettingsUI {
  return normalizeLauncherSettingsUi({ ...s, ...pickLauncherTabDefaultPatch() })
}

function applyModpackTabDefaults(s: LauncherSettingsUI, packId: ModpackIdUi): LauncherSettingsUI {
  const nextPath = { ...s.modpackInstanceParentPath }
  delete nextPath[packId]
  const nextFollow = { ...s.modpackFollowLatest }
  delete nextFollow[packId]
  const nextPin = { ...s.modpackPinnedVersionId }
  delete nextPin[packId]
  return {
    ...s,
    modpackProfiles: {
      ...s.modpackProfiles,
      [packId]: emptyPackProfile()
    },
    modpackInstanceParentPath: nextPath,
    modpackFollowLatest: nextFollow,
    modpackPinnedVersionId: nextPin
  }
}

type SettingsResetConfirmKind = 'launcher-tab' | 'all' | ModpackIdUi

function IconHome({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 9.5L12 3l9 6.5V21a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1V9.5z" />
    </svg>
  )
}

/** Engrenage (paramètres) — barre latérale + en-tête réglages. */
function IconGearCog({
  className,
  strokeWidth = 2
}: {
  className?: string
  strokeWidth?: number
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.72V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function IconGear() {
  return <IconGearCog />
}

/** Icône paramètres compacte pour la colonne PARAMÈTRES. */
function IconSettingsNav() {
  return <IconGearCog className="icon-settings-nav" strokeWidth={1.65} />
}

function SettingsToggle({
  checked,
  onChange,
  label,
  description,
  disabled
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: ReactNode
  description?: string
  disabled?: boolean
}) {
  return (
    <label className={`settings-toggle-row${disabled ? ' settings-toggle-row--disabled' : ''}`}>
      <span className="settings-toggle-control">
        <input
          type="checkbox"
          className="settings-toggle-input"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="settings-toggle-track">
          <span className="settings-toggle-thumb" />
        </span>
      </span>
      <span className="settings-toggle-text">
        {label}
        {description ? <span className="settings-toggle-desc">{description}</span> : null}
      </span>
    </label>
  )
}

function IconUser() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

function IconScreenshots() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 15l3-3 3 3 4-5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8.5" cy="9.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

function IconDiscord({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  )
}

const DISCORD_INVITE_URL = 'https://discord.gg/DCHQMzTAa8'
const COBBLESTUDIO_SITE_URL = 'https://cobblestudios.fr'
const COBBLESTUDIO_DISCORD_URL = 'https://discord.gg/tPKYqUWyYB'

/** Catégories rapport instance (jeu / modpack). */
const REPORT_INSTANCE_CATEGORIES = ['launch', 'install', 'account', 'verify', 'mods', 'other'] as const
/** Catégories rapport launcher (app). */
const REPORT_LAUNCHER_CATEGORIES = ['ui', 'login', 'updates', 'downloads', 'performance', 'other'] as const

type NewsHubSocialId =
  | 'modrinth'
  | 'website'
  | 'youtube'
  | 'x'
  | 'discord'
  | 'cobbleWebsite'
  | 'cobbleDiscord'
  | 'bmc'

/** Liens onglet Accueil (ordre d’affichage). Chaîne vide = bouton masqué. */
const NEWS_HUB_SOCIAL_DEF: { id: NewsHubSocialId; url: string }[] = [
  { id: 'modrinth', url: 'https://modrinth.com/organization/soleapixel' },
  { id: 'website', url: 'https://soleapixel.com' },
  { id: 'youtube', url: 'https://www.youtube.com/@LORD_RYVEN' },
  { id: 'x', url: 'https://x.com/Silwox_OFF' },
  { id: 'discord', url: DISCORD_INVITE_URL },
  { id: 'cobbleWebsite', url: COBBLESTUDIO_SITE_URL },
  { id: 'cobbleDiscord', url: COBBLESTUDIO_DISCORD_URL },
  { id: 'bmc', url: 'https://buymeacoffee.com/silwox' }
]

function newsHubSocialRows(): { id: NewsHubSocialId; url: string }[] {
  return NEWS_HUB_SOCIAL_DEF.filter((r) => r.url.trim().length > 0)
}

function SocialBrandImg({
  src,
  className,
  alt
}: {
  src: string
  className?: string
  alt: string
}) {
  return (
    <img
      src={src}
      alt={alt}
      className={`portal-links-brand${className ? ` ${className}` : ''}`}
      width={22}
      height={22}
      draggable={false}
    />
  )
}

const NEWS_HUB_LABEL_KEYS: Record<NewsHubSocialId, string> = {
  modrinth: 'newsView.socialModrinth',
  website: 'newsView.socialWebsite',
  youtube: 'newsView.socialYoutube',
  x: 'newsView.socialX',
  discord: 'newsView.socialDiscord',
  cobbleWebsite: 'newsView.socialCobbleWebsite',
  cobbleDiscord: 'newsView.socialCobbleDiscord',
  bmc: 'newsView.socialBmc'
}

function newsHubSocialLabelKey(id: NewsHubSocialId): string {
  return NEWS_HUB_LABEL_KEYS[id]
}

/** Rend les segments **gras** du changelog (données statiques). */
function formatChangelogLine(line: string): ReactNode {
  const nodes: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) nodes.push(line.slice(last, m.index))
    nodes.push(<strong key={`cl${k++}`}>{m[1]}</strong>)
    last = m.index + m[0].length
  }
  if (last < line.length) nodes.push(line.slice(last))
  return nodes.length > 0 ? <>{nodes}</> : line
}

type ChangelogKind = 'added' | 'changed' | 'removed' | 'fixed'

function ChangelogKindIcon({ kind }: { kind: ChangelogKind }) {
  const cls = 'news-hub-kind-icon'
  switch (kind) {
    case 'added':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
      )
    case 'changed':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 9h12M9 5l-4 4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M20 15H8M15 11l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'removed':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <path d="M5 12h14" strokeLinecap="round" />
        </svg>
      )
    case 'fixed':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path
            d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
  }
}

function ChangelogEntrySections({
  entry,
  t
}: {
  entry: LauncherChangelogEntry
  t: TFunction
}) {
  return (
    <>
      {(['added', 'changed', 'removed', 'fixed'] as const).map((key) => {
        const lines = entry[key]
        if (!lines?.length) return null
        return (
          <div key={key} className={`news-hub-change news-hub-change--${key}`}>
            <div className="news-hub-change-head">
              <span className="news-hub-change-icon" aria-hidden>
                <ChangelogKindIcon kind={key} />
              </span>
              <h4 className="news-hub-change-title">{t(`changelog.${key}`)}</h4>
            </div>
            <ul className="news-hub-change-list">
              {lines.map((line, i) => (
                <li key={i}>{formatChangelogLine(line)}</li>
              ))}
            </ul>
          </div>
        )
      })}
    </>
  )
}

function NewsHubSocialIcon({
  id,
  className
}: {
  id: NewsHubSocialId
  className?: string
}) {
  const icons: Record<NewsHubSocialId, ReactNode> = {
    modrinth: <SocialBrandImg src={socialModrinthUrl} className={className} alt="Modrinth" />,
    website: (
      <img
        src={logoUrl}
        alt=""
        className={className}
        width={26}
        height={26}
        draggable={false}
      />
    ),
    youtube: <SocialBrandImg src={socialYoutubeUrl} className={className} alt="YouTube" />,
    discord: <SocialBrandImg src={socialDiscordUrl} className={className} alt="Discord SOLEA PIXEL" />,
    cobbleWebsite: (
      <SocialBrandImg
        src={cobblestudioLogoUrl}
        className={`portal-links-brand--cobble${className ? ` ${className}` : ''}`}
        alt="Cobblestudio"
      />
    ),
    cobbleDiscord: <SocialBrandImg src={socialDiscordUrl} className={className} alt="Discord Cobblestudio" />,
    x: <SocialBrandImg src={socialXUrl} className={className} alt="X" />,
    bmc: <SocialBrandImg src={socialBmcUrl} className={className} alt="Buy Me a Coffee" />
  }
  return icons[id]
}

function IconNewsHubReport({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
    </svg>
  )
}

const NEWS_CHANGELOG_LATEST = LAUNCHER_CHANGELOG[0]
const NEWS_CHANGELOG_OLDER = LAUNCHER_CHANGELOG.slice(1)

function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—'
  if (n < 1024) return `${Math.round(n)} o`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} Mo`
  return `${(n / 1024 ** 3).toFixed(2)} Go`
}

function formatPackVersionDate(iso: string, lang: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

const MIN_BOOT_MS = 1100

function IconCheckUpdates({ className }: { className?: string } = {}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M3 21v-5h5" />
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  )
}

function IconPlay() {
  return (
    <svg className="btn-play-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  )
}

function IconStop() {
  return (
    <svg className="btn-play-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  )
}

function IconChevronDown({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconCheckMenu({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function IconPlusMenu({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 5v14M5 12h14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IconTrashMenu({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 6h18M9 6V4h6v2m-7 5v9a2 2 0 002 2h4a2 2 0 002-2v-9M10 11v6M14 11v6"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TitleBar({
  showFloatingTitle = false,
  appView,
  portalSection
}: {
  showFloatingTitle?: boolean
  /** Mirror of app-chrome data-app-view — required because titlebar is portaled to body. */
  appView?: string
  portalSection?: 'home' | 'carousel'
}) {
  const { t } = useI18n()
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    void window.solea.windowIsMaximized().then(setMaximized)
    return window.solea.onWindowMaximized(setMaximized)
  }, [])

  const toggleMax = async () => {
    const r = await window.solea.windowToggleMaximize()
    setMaximized(r.maximized)
  }

  /* Portail → document.body : évite qu’un ancêtre (#root, transforms) casse -webkit-app-region sur Windows. */
  const titleChrome = (
    <header
      className="titlebar titlebar--float"
      aria-label={t('titlebar.productName')}
      data-app-view={appView}
      data-portal-section={portalSection}
    >
      <div
        className="titlebar-drag-shim titlebar-drag-shim--primary"
        role="presentation"
        aria-hidden
        onDoubleClick={() => void toggleMax()}
      />
      <div
        className="titlebar-drag-shim titlebar-drag-shim--secondary"
        role="presentation"
        aria-hidden
        onDoubleClick={() => void toggleMax()}
      />
      {showFloatingTitle ? (
        <span className="titlebar-float-title" aria-hidden>
          {t('titlebar.productName')}
        </span>
      ) : null}
      <div className="titlebar-control-guard" aria-hidden role="presentation" />
      <div className="titlebar-controls">
        <button
          type="button"
          className="win-btn minimize"
          title={t('titlebar.minimize')}
          aria-label={t('titlebar.minimize')}
          onClick={() => void window.solea.windowMinimize()}
        >
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          </svg>
        </button>
        <button
          type="button"
          className="win-btn maximize"
          title={maximized ? t('titlebar.restore') : t('titlebar.maximize')}
          aria-label={maximized ? t('titlebar.restore') : t('titlebar.maximize')}
          onClick={() => void toggleMax()}
        >
          {maximized ? (
            <svg viewBox="0 0 12 12" aria-hidden>
              <path
                d="M4.5 2.5h5v5h-5v-5zM2.5 4.5v5h5"
                stroke="currentColor"
                strokeWidth="1.1"
                fill="none"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" aria-hidden>
              <rect x="2" y="2" width="8" height="8" stroke="currentColor" strokeWidth="1.1" fill="none" rx="0.5" />
            </svg>
          )}
        </button>
        <button
          type="button"
          className="win-btn close"
          title={t('titlebar.close')}
          aria-label={t('titlebar.close')}
          onClick={() => void window.solea.windowClose()}
        >
          <svg viewBox="0 0 12 12" aria-hidden>
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </header>
  )

  return typeof document !== 'undefined' ? createPortal(titleChrome, document.body) : null
}

function FlagUs({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 20 14" aria-hidden>
      <rect width="20" height="14" rx="1.5" fill="#b22234" />
      <path fill="#fff" d="M0 2h20v1.5H0V2zm0 3h20v1.5H0V5zm0 3h20v1.5H0V8zm0 3h20v1.5H0V11zm0 3h14v1.5H0z" />
      <rect width="8.5" height="7.5" fill="#3c3b6e" />
      <g fill="#fff">
        <circle cx="1.4" cy="1.25" r="0.45" />
        <circle cx="3.4" cy="1.25" r="0.45" />
        <circle cx="5.4" cy="1.25" r="0.45" />
        <circle cx="7.4" cy="1.25" r="0.45" />
        <circle cx="2.4" cy="2.5" r="0.45" />
        <circle cx="4.4" cy="2.5" r="0.45" />
        <circle cx="6.4" cy="2.5" r="0.45" />
        <circle cx="1.4" cy="3.75" r="0.45" />
        <circle cx="3.4" cy="3.75" r="0.45" />
        <circle cx="5.4" cy="3.75" r="0.45" />
        <circle cx="7.4" cy="3.75" r="0.45" />
        <circle cx="2.4" cy="5" r="0.45" />
        <circle cx="4.4" cy="5" r="0.45" />
        <circle cx="6.4" cy="5" r="0.45" />
        <circle cx="1.4" cy="6.25" r="0.45" />
        <circle cx="3.4" cy="6.25" r="0.45" />
        <circle cx="5.4" cy="6.25" r="0.45" />
        <circle cx="7.4" cy="6.25" r="0.45" />
      </g>
    </svg>
  )
}

function FlagFr({ className }: { className?: string } = {}) {
  return (
    <svg className={className} viewBox="0 0 20 14" aria-hidden>
      <rect width="20" height="14" rx="1.5" fill="#202020" />
      <rect x="0" y="0" width="6.67" height="14" fill="#002395" />
      <rect x="6.67" y="0" width="6.66" height="14" fill="#fff" />
      <rect x="13.33" y="0" width="6.67" height="14" fill="#e1000f" />
    </svg>
  )
}

function LoginGate({
  onLoggedIn,
  onPersistLocale
}: {
  onLoggedIn: () => void
  onPersistLocale: (l: 'en' | 'fr') => void
}) {
  const { t, locale, setLocale } = useI18n()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [langOpen, setLangOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [offlineOpen, setOfflineOpen] = useState(false)
  const [offlineName, setOfflineName] = useState('')
  const [offlineBusy, setOfflineBusy] = useState(false)
  const [offlineErr, setOfflineErr] = useState<string | null>(null)
  const [offlineWelcomeOpen, setOfflineWelcomeOpen] = useState(false)
  const offlineModalRef = useRef<HTMLDivElement>(null)
  const offlineWelcomeRef = useRef<HTMLDivElement>(null)
  useFocusTrap(offlineOpen, offlineModalRef, { onEscape: () => !offlineBusy && setOfflineOpen(false) })
  useFocusTrap(offlineWelcomeOpen, offlineWelcomeRef, { onEscape: () => setOfflineWelcomeOpen(false) })

  useEffect(() => {
    if (!langOpen) return
    const close = () => setLangOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [langOpen])

  useEffect(() => {
    void window.solea.getSettings().then((s) => {
      setLocale(s.uiLanguage === 'fr' ? 'fr' : 'en')
    })
  }, [setLocale])

  const pickLang = (l: 'en' | 'fr') => {
    setLocale(l)
    setLangOpen(false)
    onPersistLocale(l)
    void window.solea.saveSettings({ uiLanguage: l })
  }

  const connect = async () => {
    setBusy(true)
    setMsg(null)
    const r = await window.solea.addAccount()
    setBusy(false)
    if (r.ok) onLoggedIn()
    else if (r.reason === 'cancelled') setMsg(t('login.cancelled'))
    else setMsg(r.detail ?? t('login.failed'))
  }

  const submitOffline = async () => {
    if (offlineBusy) return
    const name = offlineName.trim()
    setOfflineBusy(true)
    setOfflineErr(null)
    try {
      const r = await window.solea.addOfflineAccount(name)
      if (!r.ok) {
        setOfflineErr(r.error)
        return
      }
      setOfflineOpen(false)
      setOfflineWelcomeOpen(true)
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      setOfflineErr(t('login.offlineSaveFailed', { detail }))
    } finally {
      setOfflineBusy(false)
    }
  }

  const finishOfflineWelcome = () => {
    setOfflineWelcomeOpen(false)
    onLoggedIn()
  }

  return (
    <div
      className="login-root login-root--portal"
      style={{
        backgroundImage: `url(${loginWallpaperUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center center'
      }}
    >
      <div className="login-lang-switch" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="login-lang-trigger"
          aria-expanded={langOpen}
          aria-haspopup="listbox"
          aria-label={t('login.langAria')}
          onClick={(e) => {
            e.stopPropagation()
            setLangOpen((o) => !o)
          }}
        >
          <span className="login-lang-flag" aria-hidden>
            {locale === 'fr' ? <FlagFr /> : <FlagUs />}
          </span>
          <span className="login-lang-code">{locale === 'fr' ? 'FR' : 'US'}</span>
          <svg className="login-lang-chev" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M6 9l6 6 6-6"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {langOpen && (
          <ul className="login-lang-menu" role="listbox" aria-label={t('login.langAria')}>
            <li role="none">
              <button
                type="button"
                role="option"
                aria-selected={locale === 'en'}
                className={`login-lang-option${locale === 'en' ? ' is-active' : ''}`}
                onClick={() => pickLang('en')}
              >
                <span className="login-lang-flag" aria-hidden>
                  <FlagUs />
                </span>
                <span className="login-lang-option-label">
                  <span className="login-lang-option-code">US</span>
                  <span className="login-lang-option-name">{t('login.langEnglish')}</span>
                </span>
              </button>
            </li>
            <li role="none">
              <button
                type="button"
                role="option"
                aria-selected={locale === 'fr'}
                className={`login-lang-option${locale === 'fr' ? ' is-active' : ''}`}
                onClick={() => pickLang('fr')}
              >
                <span className="login-lang-flag" aria-hidden>
                  <FlagFr />
                </span>
                <span className="login-lang-option-label">
                  <span className="login-lang-option-code">FR</span>
                  <span className="login-lang-option-name">{t('login.langFrench')}</span>
                </span>
              </button>
            </li>
          </ul>
        )}
      </div>
      <button
        type="button"
        className="login-info-trigger"
        aria-label={t('login.infoAria')}
        aria-haspopup="dialog"
        aria-expanded={infoOpen}
        aria-controls="login-info-dialog"
        onClick={(e) => {
          e.stopPropagation()
          setInfoOpen(true)
        }}
      >
        <span className="login-info-trigger-icon" aria-hidden>
          i
        </span>
        <span>{t('login.infoTrigger')}</span>
      </button>
      <LoginInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
      <div className="login-card login-card--portal">
        <img src={soleaLoginLogoUrl} alt="" className="login-wordmark login-wordmark--portal" />
        <h2 className="login-welcome-title">{t('login.title')}</h2>
        <p className="login-lead">{t('login.lead')}</p>
        <p className="login-welcome-extra">{t('login.extra')}</p>
        <button
          type="button"
          className="btn-ms btn-ms--microsoft"
          disabled={busy || offlineBusy}
          onClick={() => void connect()}
        >
          {busy ? t('login.connectBusy') : t('login.connect')}
        </button>
        <button
          type="button"
          className="btn-login-offline"
          disabled={busy || offlineBusy}
          onClick={() => {
            setOfflineErr(null)
            setOfflineName('')
            setOfflineOpen(true)
          }}
        >
          {t('login.playOffline')}
        </button>
        {msg && <p className="login-error">{msg}</p>}
        <p className="login-legal">{t('login.legal')}</p>
      </div>
      {offlineOpen ? (
        <div
          className="pack-confirm-backdrop"
          role="presentation"
          onClick={() => !offlineBusy && setOfflineOpen(false)}
        >
          <div
            ref={offlineModalRef}
            className="pack-confirm-modal login-offline-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-offline-title"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="pack-confirm-eyebrow">Solea</p>
            <h2 id="login-offline-title" className="pack-confirm-title">
              {t('login.offlineModalTitle')}
            </h2>
            <p className="pack-confirm-body login-offline-lead">{t('login.offlineModalLead')}</p>
            <div className="login-offline-field">
              <label className="login-offline-label" htmlFor="login-offline-name-input">
                <span className="login-offline-label-text">{t('login.offlinePlaceholder')}</span>
                <input
                  id="login-offline-name-input"
                  type="text"
                  className="login-offline-input"
                  value={offlineName}
                  onChange={(e) => setOfflineName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void submitOffline()
                  }}
                  placeholder={t('login.offlinePlaceholder')}
                  maxLength={16}
                  autoComplete="username"
                  autoFocus
                />
              </label>
            </div>
            {offlineErr ? <p className="login-error login-offline-err">{offlineErr}</p> : null}
            <div className="pack-confirm-actions login-offline-modal__actions">
              <button
                type="button"
                className="btn-muted login-offline-btn-cancel"
                disabled={offlineBusy}
                onClick={() => setOfflineOpen(false)}
              >
                {t('login.offlineCancel')}
              </button>
              <button
                type="button"
                className="btn-ms login-offline-btn-submit"
                disabled={offlineBusy}
                onClick={() => void submitOffline()}
              >
                {offlineBusy ? t('login.offlineBusy') : t('login.offlineValidate')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {offlineWelcomeOpen ? (
        <div className="pack-confirm-backdrop" role="presentation" onClick={finishOfflineWelcome}>
          <div
            ref={offlineWelcomeRef}
            className="pack-confirm-modal login-offline-welcome"
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-offline-welcome-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="login-offline-welcome-title" className="pack-confirm-title">
              {t('login.offlineWelcomeTitle')}
            </h2>
            <p className="pack-confirm-body">{t('login.offlineWelcomeBody')}</p>
            <div className="pack-confirm-actions">
              <button type="button" className="btn-ms" onClick={finishOfflineWelcome}>
                {t('login.offlineWelcomeOk')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function App() {
  const { t, locale, setLocale, formatPercent, formatDate } = useI18n()
  const { pushToast } = useToast()
  const [screen, setScreen] = useState<'boot' | 'login' | 'app'>('boot')
  const [testMode, setTestMode] = useState(false)
  const [modpackName, setModpackName] = useState('Palamod Recreated')
  /** Par défaut : onglet Accueil (actus). Les modpacks restent sur `home`. */
  const [view, setView] = useState<'home' | 'news' | 'settings' | 'account' | 'screenshots'>('news')
  const [portalSection, setPortalSection] = useState<'home' | 'carousel'>('home')
  const [portalCarouselIndex, setPortalCarouselIndex] = useState(0)
  const [portalPackSearchQuery, setPortalPackSearchQuery] = useState('')
  const [portalAccountOpen, setPortalAccountOpen] = useState(false)
  /** Pack settings popup (PORTAL) — null = closed. */
  const [packSettingsPackId, setPackSettingsPackId] = useState<ModpackIdUi | null>(null)
  const [settingsTab, setSettingsTab] = useState<'launcher' | ModpackIdUi>('launcher')
  const [shortcutCapture, setShortcutCapture] = useState<null | 'open' | 'news' | 'account'>(null)
  /** Onglet modpack dont le panneau lourd (RAM, etc.) est monté — retardé pour éviter le freeze au clic. */
  const [modpackSettingsReadyId, setModpackSettingsReadyId] = useState<ModpackIdUi | null>(null)
  const [packVersionChoices, setPackVersionChoices] = useState<
    { id: string; versionNumber: string; datePublished: string }[]
  >([])
  const [packVersionsBusy, setPackVersionsBusy] = useState(false)
  const [packVersionError, setPackVersionError] = useState<string | null>(null)
  const [packVersionDraft, setPackVersionDraft] = useState('')
  const packVersionListRef = useRef<HTMLDivElement>(null)
  const modpackPanelRaf2Ref = useRef(0)
  const settingsDebugTapRef = useRef({ n: 0, until: 0 })
  const [accounts, setAccounts] = useState<{ uuid: string; name: string; offline: boolean }[]>([])
  const [activeAcc, setActiveAcc] = useState<{ name: string; uuid: string; offline?: boolean } | null>(
    null
  )
  const [menuOpen, setMenuOpen] = useState(false)
  const [addAccountModalOpen, setAddAccountModalOpen] = useState(false)
  const [addAccountStep, setAddAccountStep] = useState<'pick' | 'offline'>('pick')
  const [addAccountOfflineName, setAddAccountOfflineName] = useState('')
  const [addAccountBusy, setAddAccountBusy] = useState(false)
  const [addAccountErr, setAddAccountErr] = useState<string | null>(null)
  const addAccountModalRef = useRef<HTMLDivElement>(null)
  /** Dernière issue du refresh MS sur l’accueil — évite de spammer les toasts si la session reste invalide. */
  const sessionRefreshPrevOkRef = useRef<boolean | null>(null)
  const [phase, setPhase] = useState<'idle' | 'installing' | 'uninstalling' | 'busy'>('idle')
  const [downloadsOpen, setDownloadsOpen] = useState(false)
  const [downloadJobs, setDownloadJobs] = useState<PortalDownloadJob[]>([])
  const [downloadRecent, setDownloadRecent] = useState<PortalDownloadRecent[]>(() => loadDownloadRecent())
  const [downloadRecentClearedAt, setDownloadRecentClearedAt] = useState(() => loadDownloadRecentClearedAt())
  const [installLine, setInstallLine] = useState('')
  const [installPct, setInstallPct] = useState(0)
  const [installIndeterminate, setInstallIndeterminate] = useState(false)
  const [installUiMode, setInstallUiMode] = useState<'install' | 'download' | 'uninstall'>('install')
  const [fakeSetupOpen, setFakeSetupOpen] = useState(false)
  const backgroundInstallOrUninstall = phase === 'installing' || phase === 'uninstalling'
  const [settings, setSettings] = useState<LauncherSettingsUI>(emptySettings)
  /** Fond wallpaper derrière l’UI : chrome givré OU Liquid Glass (même pipeline `data-chrome-glass`). */
  const uiGlassBackdrop = settings.uiChromeGlass || settings.uiLiquidGlass
  const [settingsFb, setSettingsFb] = useState<{ text: string; ok: boolean } | null>(null)
  const [launchPhase, setLaunchPhase] = useState<'idle' | 'launching' | 'running'>('idle')
  const [launchDots, setLaunchDots] = useState(1)
  const [primaryActionAck, setPrimaryActionAck] = useState(false)
  const primaryActionAckTimerRef = useRef(0)
  const modpackRefreshFlightRef = useRef<Promise<void> | null>(null)
  const [memoryStats, setMemoryStats] = useState<{ totalGiB: number } | null>(null)
  const [packInstanceDetails, setPackInstanceDetails] = useState<{
    installed: boolean
    sizeBytes: number | null
    instanceRoot: string
  } | null>(null)
  const [cacheStats, setCacheStats] = useState<{
    launcherCachesBytes: number
    launcherLogsBytes: number
  } | null>(null)
  const [allModpacksAction, setAllModpacksAction] = useState<ModpackActionInfoRow[] | null>(null)
  const [showModpackUpdatesModal, setShowModpackUpdatesModal] = useState(false)
  const modpackUpdatesModalShownRef = useRef(false)
  const [activeModpackId, setActiveModpackId] = useState<ModpackIdUi>('palamod-recreated')
  const [modpacksList, setModpacksList] = useState<{ id: string; displayName: string }[]>([])
  const [packSwitching, setPackSwitching] = useState(false)
  const [settingsVerifyResult, setSettingsVerifyResult] = useState<
    | null
    | { ok: true }
    | { ok: false; reason: string; detail?: string; paths?: string[] }
  >(null)
  const [checkUpdateBusy, setCheckUpdateBusy] = useState(false)
  const [packMaintBusy, setPackMaintBusy] = useState(false)
  const [packMaintConfirm, setPackMaintConfirm] = useState<
    null | { kind: 'reinstall' | 'uninstall'; packId: ModpackIdUi }
  >(null)
  const [instancePathConfirm, setInstancePathConfirm] = useState<
    null | { packId: ModpackIdUi; parentPath: string | null; newRootPreview: string }
  >(null)
  const [instancePathBusy, setInstancePathBusy] = useState(false)
  /** Aperçu du chemin résolu avant/après choix (dossier parent ou défaut), jusqu’à annulation ou enregistrement. */
  const [instancePathUiPreview, setInstancePathUiPreview] = useState<{
    parentPath: string | null
    resolvedRoot: string
  } | null>(null)
  const [cacheClearConfirm, setCacheClearConfirm] = useState<null | CacheClearKind>(null)
  const [memoryClearOpen, setMemoryClearOpen] = useState(false)
  const [settingsResetConfirm, setSettingsResetConfirm] = useState<SettingsResetConfirmKind | null>(null)
  const settingsResetModalRef = useRef<HTMLDivElement>(null)
  const [launcherVersion, setLauncherVersion] = useState('')
  const [launcherMeta, setLauncherMeta] = useState<{
    knownVersion?: string
    lastLauncherUpdatedAt?: string | null
  } | null>(null)
  const [modpackActivityById, setModpackActivityById] = useState<
    Record<string, { lastPlayAt?: string; lastInstallAt?: string }>
  >({})
  const [recentGames, setRecentGames] = useState<
    {
      modpackId: string
      worldName: string | null
      worldFolder: string | null
      atMs: number
      kind: 'world' | 'server' | 'pack'
    }[]
  >([])
  const [playHoursById, setPlayHoursById] = useState<Record<string, number>>({})
  const [bootProgress, setBootProgress] = useState(0)
  const [bootDots, setBootDots] = useState(1)
  const [accountSkinKey, setAccountSkinKey] = useState(0)
  const [accountFb, setAccountFb] = useState<string | null>(null)
  const [accountSessionWarn, setAccountSessionWarn] = useState(false)
  const [creditsModalOpen, setCreditsModalOpen] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)
  const [reportScope, setReportScope] = useState<'launcher' | 'instance'>('instance')
  const [reportHelpOpen, setReportHelpOpen] = useState(false)
  const [reportModpackId, setReportModpackId] = useState<string>('palamod-recreated')
  const [reportCategory, setReportCategory] = useState<string>('launch')
  const [reportDetails, setReportDetails] = useState('')
  const [reportIncludeTech, setReportIncludeTech] = useState(true)
  const [reportSending, setReportSending] = useState(false)
  const [settingsGlossaryKey, setSettingsGlossaryKey] = useState<SettingsGlossaryKey | null>(null)
  const [updateDownloaded, setUpdateDownloaded] = useState(false)
  const [prefersRm, setPrefersRm] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const viewRef = useRef(view)
  viewRef.current = view
  const packSettingsPackIdRef = useRef(packSettingsPackId)
  packSettingsPackIdRef.current = packSettingsPackId
  const settingsBaselineRef = useRef<LauncherSettingsUI | null>(null)
  const pendingNavRef = useRef<null | (() => void | Promise<void>)>(null)
  const prevAppViewRef = useRef(view)
  const [settingsUnsavedOpen, setSettingsUnsavedOpen] = useState(false)
  const [settingsUnsavedBusy, setSettingsUnsavedBusy] = useState(false)
  const manualUpdateCheckRef = useRef(false)
  const installBusyRef = useRef(false)
  const downloadJobsRef = useRef<PortalDownloadJob[]>([])
  downloadJobsRef.current = downloadJobs
  const downloadPumpRef = useRef(false)
  const activeDownloadJobIdRef = useRef<string | null>(null)
  const downloadRecentRef = useRef(downloadRecent)
  downloadRecentRef.current = downloadRecent
  const packMaintBusyRef = useRef(false)
  packMaintBusyRef.current = packMaintBusy
  /** Simulation install/update (mode test) — ignore les événements IPC de progression. */
  const fakeInstallActiveRef = useRef(false)
  const fakeInstallIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const launchBusyRef = useRef(false)
  const reportModalRef = useRef<HTMLDivElement>(null)
  const modpackUi = useMemo(() => {
    if (allModpacksAction === null) {
      return {
        loading: true,
        needsInstall: false,
        needsUpdate: false,
        needsVersionChange: false,
        error: undefined as string | undefined
      }
    }
    const cur = allModpacksAction.find((p) => p.id === activeModpackId)
    if (!cur) {
      return {
        loading: false,
        needsInstall: true,
        needsUpdate: false,
        needsVersionChange: false,
        error: undefined as string | undefined
      }
    }
    return {
      loading: false,
      needsInstall: cur.needsInstall,
      needsUpdate: cur.needsUpdate,
      needsVersionChange: Boolean(cur.needsVersionChange),
      error: cur.error
    }
  }, [allModpacksAction, activeModpackId])

  useEffect(() => {
    if (modpackUi.needsInstall) setMenuOpen(false)
  }, [modpackUi.needsInstall])

  useEffect(() => {
    if (!settings.discordRichPresence) return
    const label =
      screen === 'boot'
        ? t('discordPresence.boot')
        : screen === 'login'
          ? t('discordPresence.login')
          : (
              {
                home: t('shell.home'),
                news: t('shell.news'),
                settings: t('shell.settings'),
                account: t('shell.account'),
                screenshots: t('shell.screenshots')
              } as const
            )[view]
    void window.solea.setDiscordLauncherScreenLabel(label)
  }, [screen, view, settings.discordRichPresence, t])

  const packNeedsAction =
    modpackUi.needsInstall || modpackUi.needsUpdate || modpackUi.needsVersionChange

  const reportInstanceSelectOptions = useMemo(
    () =>
      modpacksList
        .filter((m) => isModpackId(m.id))
        .map((m) => ({ value: m.id, label: m.displayName })),
    [modpacksList]
  )

  const reportCategorySelectOptions = useMemo(() => {
    if (reportScope === 'launcher') {
      return REPORT_LAUNCHER_CATEGORIES.map((value) => ({
        value,
        label: t(`home.report.catLauncher.${value}`)
      }))
    }
    return REPORT_INSTANCE_CATEGORIES.map((value) => ({
      value,
      label: t(`home.report.cat.${value}`)
    }))
  }, [reportScope, t])

  const reduceMotionEffective = useMemo(
    () => settings.uiReduceMotion || prefersRm,
    [settings.uiReduceMotion, prefersRm]
  )
  const { displayView, phase: viewPhase } = useShellViewTransition(view, reduceMotionEffective)
  /* PORTAL UI always on — keep data-ui-v3 / --v3 classes for CSS hooks */

  const triggerPrimaryActionAck = useCallback(() => {
    if (reduceMotionEffective) return
    window.clearTimeout(primaryActionAckTimerRef.current)
    setPrimaryActionAck(true)
    primaryActionAckTimerRef.current = window.setTimeout(() => setPrimaryActionAck(false), 520)
  }, [reduceMotionEffective])

  const uiSoundPrefs: UiSoundPrefs = useMemo(
    () => ({
      master: settings.uiSounds,
      reduceMotion: reduceMotionEffective,
      volume:
        typeof settings.uiSoundVolume === 'number' && !Number.isNaN(settings.uiSoundVolume)
          ? settings.uiSoundVolume
          : 1,
      onInstall: settings.uiSoundInstall !== false,
      onLaunch: settings.uiSoundLaunch !== false
    }),
    [
      settings.uiSounds,
      settings.uiSoundVolume,
      settings.uiSoundInstall,
      settings.uiSoundLaunch,
      reduceMotionEffective
    ]
  )

  const chromeWallpaperUrl = useMemo(() => {
    if (displayView === 'settings') return LOGIN_WALLPAPER
    if (displayView === 'news' || displayView === 'screenshots') return NEWS_WALLPAPER
    if (displayView === 'home' && isModpackId(activeModpackId)) {
      return MODPACK_THEME[activeModpackId].wallpaper
    }
    if (isModpackId(activeModpackId)) return MODPACK_THEME[activeModpackId].wallpaper
    return NEWS_WALLPAPER
  }, [displayView, activeModpackId])

  const flushSkinAnimationRef = useRef<(v: SkinViewerAnimation) => void>(() => {})

  useEffect(() => {
    flushSkinAnimationRef.current = (v: SkinViewerAnimation) => {
      const merged = { ...settingsRef.current, skinViewerAnimation: v }
      void window.solea.saveSettings(serializeLauncherSettingsForIpc(merged)).then((r) => {
        if (!r.ok) {
          pushToast(r.error, 'error')
          void window.solea.getSettings().then((s) => setSettings(normalizeLauncherSettingsUi(s as LauncherSettingsUI)))
        } else if (settingsBaselineRef.current) {
          settingsBaselineRef.current = { ...settingsBaselineRef.current, skinViewerAnimation: v }
        }
      })
    }
  }, [pushToast])

  const debouncedFlushSkinAnimation = useMemo(
    () => debounce((v: SkinViewerAnimation) => flushSkinAnimationRef.current(v), 420),
    []
  )

  const persistSkinViewerAnimation = useCallback(
    (v: SkinViewerAnimation) => {
      setSettings((s) => ({ ...s, skinViewerAnimation: v }))
      debouncedFlushSkinAnimation(v)
    },
    [debouncedFlushSkinAnimation]
  )

  const refreshAllModpacksAction = useCallback(async (opts?: { force?: boolean }) => {
    const force = !!opts?.force
    if (force) modpackRefreshFlightRef.current = null
    if (modpackRefreshFlightRef.current && !force) {
      await modpackRefreshFlightRef.current
      return
    }
    const p = (async () => {
      try {
        const r = await window.solea.getAllModpacksActionInfo(force)
        setAllModpacksAction(r.packs)
      } catch {
        setAllModpacksAction([])
      }
    })().finally(() => {
      modpackRefreshFlightRef.current = null
    })
    modpackRefreshFlightRef.current = p
    await p
  }, [])

  useEffect(() => {
    if (!allModpacksAction?.length) return
    const hasOutdated = allModpacksAction.some((p) => p.needsUpdate && !p.needsInstall)
    if (!hasOutdated || modpackUpdatesModalShownRef.current) return
    modpackUpdatesModalShownRef.current = true
    setShowModpackUpdatesModal(true)
  }, [allModpacksAction])

  const refreshModpackActivity = useCallback(async () => {
    const [m, meta, recent, hours] = await Promise.all([
      window.solea.getModpackActivity(),
      window.solea.getLauncherMeta(),
      window.solea.getRecentGames().catch(() => []),
      window.solea.getModpackPlayHours().catch(() => ({}))
    ])
    setModpackActivityById(m)
    setLauncherMeta(meta)
    setRecentGames(recent)
    setPlayHoursById(hours)
  }, [])

  const refreshAuth = useCallback(async () => {
    const s = await window.solea.getAuthState()
    setScreen(s.requiresMicrosoftLogin ? 'login' : 'app')
  }, [])

  const loadAccounts = useCallback(async () => {
    const [list, active] = await Promise.all([window.solea.listAccounts(), window.solea.getActiveAccount()])
    setAccounts(list)
    setActiveAcc(active)
  }, [])

  useEffect(() => {
    if (view === 'account') {
      setAccountFb(null)
      void loadAccounts()
    }
  }, [view, loadAccounts])

  useEffect(() => {
    if (screen !== 'app') return
    void refreshModpackActivity()
  }, [screen, refreshModpackActivity])

  useEffect(() => {
    sessionRefreshPrevOkRef.current = null
  }, [activeAcc?.uuid])

  useEffect(() => {
    if (screen !== 'app' || view !== 'home' || !activeAcc || activeAcc.offline) {
      setAccountSessionWarn(false)
      return
    }
    let cancelled = false
    void window.solea.refreshActiveAccount().then((r) => {
      if (cancelled) return
      if (r.ok) {
        sessionRefreshPrevOkRef.current = true
        setAccountSessionWarn(false)
        return
      }
      const prev = sessionRefreshPrevOkRef.current
      sessionRefreshPrevOkRef.current = false
      setAccountSessionWarn(true)
      if (prev === null || prev === true) {
        pushToast(t('account.toastMicrosoftSessionFailed', { detail: r.error }), 'error', 10000)
      }
    })
    return () => {
      cancelled = true
    }
  }, [screen, view, activeAcc?.uuid, activeAcc?.offline, pushToast, t])

  useEffect(() => {
    if (activeAcc?.offline && view === 'account') {
      setView('news')
    }
  }, [activeAcc?.offline, activeAcc?.uuid, view])

  useEffect(() => {
    if (!settingsGlossaryKey || view !== 'settings') return
    const onDoc = (e: MouseEvent) => {
      const tgt = e.target
      if (
        tgt instanceof Element &&
        (tgt.closest('.settings-glossary-wrap') || tgt.closest('.settings-glossary-pop'))
      ) {
        return
      }
      setSettingsGlossaryKey(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [settingsGlossaryKey, view])

  useEffect(() => {
    if (!settingsGlossaryKey) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsGlossaryKey(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsGlossaryKey])

  useEffect(() => {
    if (view !== 'settings') setSettingsGlossaryKey(null)
  }, [view])

  useLayoutEffect(() => {
    if (screen !== 'app') {
      prevAppViewRef.current = view
      return
    }
    if (view === 'settings' && prevAppViewRef.current !== 'settings') {
      settingsBaselineRef.current = cloneLauncherSettings(settingsRef.current)
    }
    prevAppViewRef.current = view
  }, [view, screen])

  useLayoutEffect(() => {
    if (!packSettingsPackId) return
    settingsBaselineRef.current = cloneLauncherSettings(settingsRef.current)
  }, [packSettingsPackId])

  /** Legacy: pack tab on full settings → pack popup instead. */
  useEffect(() => {
    if (view !== 'settings' || !isModpackId(settingsTab)) return
    const packId = settingsTab
    setSettingsTab('launcher')
    setPackSettingsPackId(packId)
    setActiveModpackId(packId)
    setView('home')
  }, [view, settingsTab])

  const tryLeaveSettings = useCallback((action: () => void | Promise<void>) => {
    const inSettings = viewRef.current === 'settings'
    const inPackModal = packSettingsPackIdRef.current !== null
    if (!inSettings && !inPackModal) {
      void action()
      return
    }
    const baseline = settingsBaselineRef.current
    if (!baseline || !isLauncherSettingsDirty(baseline, settingsRef.current)) {
      void action()
      return
    }
    pendingNavRef.current = action
    setSettingsUnsavedOpen(true)
  }, [])

  useLayoutEffect(() => {
    applyAppearanceSettings(settings)
    if (settings.uiTheme !== 'solea_pixel' && isLegacyOrangeAccent(settings.uiAccentHex)) {
      void window.solea.saveSettings({ uiAccentHex: '#FFD54A' }).then(() => {
        void window.solea.getSettings().then((s) => setSettings(normalizeLauncherSettingsUi(s)))
      })
    }
  }, [settings])

  useEffect(() => {
    setLocale(settings.uiLanguage)
  }, [settings.uiLanguage, setLocale])

  useEffect(() => {
    if (settings.uiTheme !== 'system') return
    return subscribeSystemTheme(() => applyAppearanceSettings(settingsRef.current))
  }, [settings.uiTheme])

  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => {
      setPrefersRm(m.matches)
      applyAppearanceSettings(settingsRef.current)
    }
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-ui-v3', '1')
    return () => root.removeAttribute('data-ui-v3')
  }, [])

  /** Précharge wallpapers + icônes pack pour éviter les flashs noirs / images « cassées ». */
  useEffect(() => {
    const urls = new Set<string>([
      homeMinecraftWallpaperUrl,
      loginWallpaperUrl,
      bootSplashUrl,
      logoUrl,
      soleaLoginLogoUrl,
      ...Object.values(MODPACK_THEME).flatMap((t) => [t.wallpaper, t.sidebarIcon, t.banner])
    ])
    const imgs: HTMLImageElement[] = []
    for (const src of urls) {
      if (!src) continue
      const img = new Image()
      img.decoding = 'async'
      img.src = src
      imgs.push(img)
    }
    return () => {
      for (const img of imgs) {
        img.src = ''
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const start = performance.now()
    let rafId = 0

    const tickProgress = () => {
      if (cancelled) return
      const elapsed = performance.now() - start
      const p = Math.min(99, (elapsed / MIN_BOOT_MS) * 100)
      setBootProgress(p)
      if (elapsed < MIN_BOOT_MS) rafId = requestAnimationFrame(tickProgress)
    }
    rafId = requestAnimationFrame(tickProgress)

    const pathsP = window.solea.getPaths().then((p) => {
      if (cancelled) return
      setTestMode(p.testMode)
      if (p.modpackDisplayName) {
        setModpackName(normalizeModpackDisplayName(p.activeModpackId, p.modpackDisplayName))
      }
      if (p.modpacks?.length) {
        setModpacksList(
          p.modpacks.map((m) => ({
            ...m,
            displayName: normalizeModpackDisplayName(m.id, m.displayName) || m.displayName
          }))
        )
      }
      if (p.activeModpackId && isModpackId(p.activeModpackId)) setActiveModpackId(p.activeModpackId)
    })

    const authP = window.solea.getAuthState()
    const settingsP = window.solea
      .getSettings()
      .then((s) => {
        if (!cancelled) setSettings(normalizeLauncherSettingsUi(s))
      })
      .catch(() => {})

    void Promise.all([pathsP, authP, settingsP])
      .then(([, auth]) => {
        if (cancelled) return
        const elapsed = performance.now() - start
        const wait = Math.max(0, MIN_BOOT_MS - elapsed)
        window.setTimeout(() => {
          if (cancelled) return
          setBootProgress(100)
          window.setTimeout(() => {
            if (!cancelled) setScreen(auth.requiresMicrosoftLogin ? 'login' : 'app')
          }, 240)
        }, wait)
      })
      .catch(() => {
        if (cancelled) return
        setBootProgress(100)
        window.setTimeout(() => {
          if (!cancelled) setScreen('login')
        }, 400)
      })

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
    }
  }, [])

  useEffect(() => {
    if (screen !== 'app') return
    void loadAccounts()
    void window.solea.getSettings().then((s) => setSettings(normalizeLauncherSettingsUi(s)))
    // Defer full pack action scan so first paint of PORTAL hub stays snappy.
    const refreshTimer = window.setTimeout(() => {
      void refreshAllModpacksAction()
    }, 180)
    void window.solea.getAppVersion().then(setLauncherVersion)
    void window.solea.isGameRunning().then((run) => {
      if (run) setLaunchPhase('running')
    })
    void window.solea.getPaths().then((p) => {
      if (p.modpackDisplayName) {
        setModpackName(normalizeModpackDisplayName(p.activeModpackId, p.modpackDisplayName))
      }
      if (p.modpacks?.length) {
        setModpacksList(
          p.modpacks.map((m) => ({
            ...m,
            displayName: normalizeModpackDisplayName(m.id, m.displayName) || m.displayName
          }))
        )
      }
      if (p.activeModpackId && isModpackId(p.activeModpackId)) setActiveModpackId(p.activeModpackId)
    })
    return () => window.clearTimeout(refreshTimer)
  }, [screen, loadAccounts, refreshAllModpacksAction])

  const portalCarouselPacks = useMemo(
    () => modpacksList.filter((m) => isModpackId(m.id)),
    [modpacksList]
  )

  useEffect(() => {
    if (portalSection !== 'carousel' && portalPackSearchQuery) {
      setPortalPackSearchQuery('')
    }
  }, [portalSection, portalPackSearchQuery])

  /** Tape → le carrousel se place sur le premier pack qui match (reste dessus à la fermeture). */
  useEffect(() => {
    const q = portalPackSearchQuery.trim()
    if (!q || portalCarouselPacks.length === 0) return
    const matches = filterPacksBySearch(portalCarouselPacks, q)
    if (!matches.length) return
    const idx = portalCarouselPacks.findIndex((m) => m.id === matches[0]!.id)
    if (idx >= 0) setPortalCarouselIndex(idx)
  }, [portalPackSearchQuery, portalCarouselPacks])

  useEffect(() => {
    if (portalCarouselPacks.length === 0) return
    if (portalCarouselIndex >= portalCarouselPacks.length) {
      setPortalCarouselIndex(0)
    }
  }, [portalCarouselPacks, portalCarouselIndex])

  /** Prefetch wallpaper + focused pack action-info while browsing the carousel. */
  useEffect(() => {
    if (screen !== 'app' || view !== 'news' || portalSection !== 'carousel') return
    const packs = portalCarouselPacks
    if (!packs.length) return
    const focused = packs[((portalCarouselIndex % packs.length) + packs.length) % packs.length]
    if (!focused || !isModpackId(focused.id)) return
    const wall = MODPACK_THEME[focused.id].wallpaper
    const img = new Image()
    img.src = wall
  }, [screen, view, portalSection, portalCarouselIndex, portalCarouselPacks])

  useEffect(() => {
    if (screen !== 'app') return
    const offA = window.solea.onUpdaterAvailable((p) => {
      manualUpdateCheckRef.current = false
      pushToast(t('updater.available', { version: p.version }), 'info', 18_000, {
        label: t('updater.toastDownloadNow'),
        onClick: () => {
          void window.solea.downloadUpdate().then((r) => {
            if (!r.ok) pushToast(r.error, 'error')
          })
        }
      })
    })
    const offN = window.solea.onUpdaterNotAvailable(() => {
      if (!manualUpdateCheckRef.current) return
      manualUpdateCheckRef.current = false
      pushToast(t('updater.none'), 'success')
    })
    const offD = window.solea.onUpdaterDownloaded(() => {
      setUpdateDownloaded(true)
      pushToast(t('updater.downloaded'), 'success', 14_000, {
        label: t('updater.restartNow'),
        onClick: () => {
          void window.solea.quitAndInstall()
        }
      })
    })
    const offE = window.solea.onUpdaterError((msg) => {
      if (manualUpdateCheckRef.current) manualUpdateCheckRef.current = false
      const m = msg?.trim() ?? ''
      const net = /network|net::|econnrefused|timeout|enotfound|econnreset|failed to fetch|getaddrinfo|offline/i.test(
        m
      )
      const text = net
        ? t('updater.errorNetwork', { detail: m || t('updater.error') })
        : m
          ? `${m} ${t('updater.errorCodeHint')}`
          : t('updater.error')
      pushToast(text, 'error', net ? 10000 : 7000)
    })
    return () => {
      offA()
      offN()
      offD()
      offE()
    }
  }, [screen, t, pushToast])

  const runSelectModpack = async (id: ModpackIdUi) => {
    if (id === activeModpackId && view === 'home') return
    setView('home')
    if (id === activeModpackId) return
    const prevId = activeModpackId
    const prevName = modpackName
    setPackSwitching(true)
    // Mise à jour optimiste : évite le contour « actif » sur l’ancien pack pendant l’IPC
    // (ex. Actus → autre pack : un frame avec view=home et l’id précédent).
    setActiveModpackId(id)
    const listName = modpacksList.find((m) => m.id === id)?.displayName
    if (listName) setModpackName(listName)
    await new Promise((r) => setTimeout(r, 90))
    const r = await window.solea.setActiveModpack(id)
    if (!r.ok) {
      pushToast(r.error, 'error')
      setActiveModpackId(prevId)
      setModpackName(prevName)
      setPackSwitching(false)
      return
    }
    setActiveModpackId(r.activeModpackId as ModpackIdUi)
    const p = await window.solea.getPaths()
    if (p.modpackDisplayName) {
      setModpackName(normalizeModpackDisplayName(p.activeModpackId, p.modpackDisplayName))
    }
    await refreshAllModpacksAction()
    void refreshModpackActivity()
    void window.solea.isGameRunning().then((run) => {
      setLaunchPhase((prev) => {
        if (run) return 'running'
        // Pendant le lancement, isGameRunning est souvent encore false : ne pas repasser à Play.
        if (prev === 'launching') return 'launching'
        return 'idle'
      })
    })
    window.setTimeout(() => setPackSwitching(false), 360)
  }

  const selectModpack = (id: ModpackIdUi) => {
    tryLeaveSettings(() => runSelectModpack(id))
  }

  useEffect(() => {
    return window.solea.onGameExited(() => {
      setLaunchPhase('idle')
      void refreshModpackActivity()
    })
  }, [refreshModpackActivity])

  useEffect(() => {
    setPortalAmbientSuspendedByGame(launchPhase === 'launching' || launchPhase === 'running')
  }, [launchPhase])

  useEffect(() => {
    if (launchPhase !== 'running') return
    const id = window.setInterval(() => {
      void window.solea.isGameRunning().then((run) => {
        if (!run) {
          setLaunchPhase('idle')
          void refreshModpackActivity()
        }
      })
    }, 2500)
    return () => window.clearInterval(id)
  }, [launchPhase, refreshModpackActivity])

  useEffect(() => {
    void window.solea.getMemoryStats().then(
      (s) => setMemoryStats({ totalGiB: s.totalGiB }),
      () => setMemoryStats({ totalGiB: 16 })
    )
  }, [])

  useEffect(() => {
    cancelAnimationFrame(modpackPanelRaf2Ref.current)
    modpackPanelRaf2Ref.current = 0
    if (!packSettingsPackId || !isModpackId(packSettingsPackId)) {
      setModpackSettingsReadyId(null)
      return
    }
    setModpackSettingsReadyId(null)
    const target = packSettingsPackId
    let cancelled = false
    const id1 = requestAnimationFrame(() => {
      if (cancelled) return
      modpackPanelRaf2Ref.current = requestAnimationFrame(() => {
        modpackPanelRaf2Ref.current = 0
        if (!cancelled) setModpackSettingsReadyId(target)
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(id1)
      cancelAnimationFrame(modpackPanelRaf2Ref.current)
      modpackPanelRaf2Ref.current = 0
    }
  }, [packSettingsPackId])

  useEffect(() => {
    setSettingsVerifyResult(null)
  }, [modpackSettingsReadyId])

  useEffect(() => {
    setInstancePathUiPreview(null)
  }, [modpackSettingsReadyId])

  useEffect(() => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) {
      setPackVersionChoices([])
      setPackVersionError(null)
      setPackVersionDraft('')
      return
    }
    if (settings.modpackFollowLatest?.[modpackSettingsReadyId] !== false) {
      setPackVersionChoices([])
      setPackVersionError(null)
      return
    }
    const packId = modpackSettingsReadyId
    const row = allModpacksAction?.find((p) => p.id === packId)
    setPackVersionDraft(
      settings.modpackPinnedVersionId?.[packId] || row?.installedVersionId || ''
    )
    let cancelled = false
    setPackVersionsBusy(true)
    setPackVersionError(null)
    void window.solea.listModpackVersions(packId).then((r) => {
      if (cancelled) return
      setPackVersionsBusy(false)
      if (!r.ok) {
        setPackVersionChoices([])
        setPackVersionError(r.error ?? t('settings.packVersionEmpty'))
        return
      }
      setPackVersionChoices(r.versions)
      setPackVersionDraft((cur) => cur || r.versions[0]?.id || '')
    })
    return () => {
      cancelled = true
    }
  }, [
    modpackSettingsReadyId,
    settings.modpackFollowLatest,
    settings.modpackPinnedVersionId,
    allModpacksAction,
    t
  ])

  useLayoutEffect(() => {
    const list = packVersionListRef.current
    if (!list || !packVersionDraft || packVersionsBusy) return
    const selected = list.querySelector<HTMLElement>('.modpack-version-policy__option.is-selected')
    if (!selected) return
    const listRect = list.getBoundingClientRect()
    const selectedRect = selected.getBoundingClientRect()
    if (selectedRect.top < listRect.top + 4) {
      list.scrollTop -= listRect.top - selectedRect.top + 6
    } else if (selectedRect.bottom > listRect.bottom - 4) {
      list.scrollTop += selectedRect.bottom - listRect.bottom + 6
    }
    const view = list.getBoundingClientRect()
    const clippedTop = [...list.querySelectorAll<HTMLElement>('.modpack-version-policy__option')].find(
      (el) => {
        const rect = el.getBoundingClientRect()
        return rect.top < view.top - 0.5 && rect.bottom > view.top + 0.5
      }
    )
    if (clippedTop) {
      const nextTop = clippedTop.getBoundingClientRect().bottom - view.top + list.scrollTop + 2
      const selectedAfter = selected.getBoundingClientRect()
      if (selectedAfter.bottom - (nextTop - list.scrollTop) <= view.bottom - 2) {
        list.scrollTop = nextTop
      }
    }
  }, [packVersionDraft, packVersionChoices, packVersionsBusy])

  useEffect(() => {
    if (!packSettingsPackId || !isModpackId(packSettingsPackId)) {
      setPackInstanceDetails(null)
      return
    }
    const packId = packSettingsPackId
    setPackInstanceDetails(null)
    let cancelled = false
    void window.solea.getModpackInstanceDetails(packId).then((d) => {
      if (cancelled) return
      setPackInstanceDetails({
        installed: d.installed,
        sizeBytes: d.sizeBytes,
        instanceRoot: d.instanceRoot
      })
    })
    return () => {
      cancelled = true
    }
  }, [
    packSettingsPackId,
    packMaintBusy,
    phase,
    packSettingsPackId ? settings.modpackInstanceParentPath?.[packSettingsPackId] ?? '' : ''
  ])

  const installLocationUi = useMemo(() => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) {
      return {
        displayedRoot: '',
        showCustomBadge: false,
        showLoadingPath: true,
        resetDisabled: true,
        showPendingStrip: false
      }
    }
    const id = modpackSettingsReadyId
    const savedCustom = settings.modpackInstanceParentPath?.[id]?.trim() ?? ''
    const previewParent = instancePathUiPreview?.parentPath
    const hasPreviewCustom = typeof previewParent === 'string' && previewParent.trim() !== ''
    const displayedRoot =
      instancePathUiPreview?.resolvedRoot ?? packInstanceDetails?.instanceRoot ?? ''
    const pendingResetToDefault =
      instancePathUiPreview !== null &&
      instancePathUiPreview.parentPath === null &&
      Boolean(savedCustom)
    const resetDisabled =
      packMaintBusy ||
      instancePathBusy ||
      (!savedCustom && !hasPreviewCustom) ||
      pendingResetToDefault
    const showCustomBadge = instancePathUiPreview !== null ? hasPreviewCustom : Boolean(savedCustom)
    const showLoadingPath = packInstanceDetails === null && instancePathUiPreview === null
    const showPendingStrip = Boolean(instancePathConfirm)
    return {
      displayedRoot,
      showCustomBadge,
      showLoadingPath,
      resetDisabled,
      showPendingStrip
    }
  }, [
    modpackSettingsReadyId,
    settings.modpackInstanceParentPath,
    instancePathUiPreview,
    packInstanceDetails,
    packMaintBusy,
    instancePathBusy,
    instancePathConfirm
  ])

  useEffect(() => {
    if (view !== 'settings' || settingsTab !== 'launcher') {
      setCacheStats(null)
      return
    }
    let cancelled = false
    void window.solea.getCacheStats().then((s) => {
      if (!cancelled) setCacheStats(s)
    })
    return () => {
      cancelled = true
    }
  }, [view, settingsTab])

  useEffect(() => {
    if (launchPhase !== 'launching') {
      setLaunchDots(1)
      return
    }
    if (settings.uiReduceMotion) return
    const id = window.setInterval(() => {
      setLaunchDots((d) => (d % 3) + 1)
    }, 450)
    return () => window.clearInterval(id)
  }, [launchPhase, settings.uiReduceMotion])

  useEffect(() => {
    if (screen !== 'boot') {
      setBootDots(1)
      return
    }
    if (reduceMotionEffective) return
    const id = window.setInterval(() => {
      setBootDots((d) => (d % 3) + 1)
    }, 450)
    return () => window.clearInterval(id)
  }, [screen, reduceMotionEffective])

  useEffect(() => {
    let raf = 0
    let latest: Parameters<Parameters<typeof window.solea.onInstallProgress>[0]>[0] | null = null
    const flush = () => {
      raf = 0
      const p = latest
      latest = null
      if (!p) return
      if (fakeInstallActiveRef.current) return
      if (p.source === 'vanilla') return
      const isUninstall = p.task === 'uninstall' || p.phase === 'uninstall'
      const line =
        p.detail === '__scan__'
          ? isUninstall
            ? t('uninstall.scanning')
            : t('install.prepare')
          : (p.detail ?? p.phase)
      setInstallLine(line)
      const pct = p.total > 0 ? Math.round((p.current / p.total) * 100) : 0
      if (p.total > 0) {
        setInstallIndeterminate(false)
        setInstallPct(pct)
      } else {
        setInstallIndeterminate(true)
        setInstallPct(0)
      }
      const jobId = activeDownloadJobIdRef.current
      if (jobId) {
        setDownloadJobs((prev) =>
          prev.map((j) =>
            j.jobId === jobId && (j.status === 'running' || j.status === 'paused')
              ? {
                  ...j,
                  line,
                  pct: p.total > 0 ? pct : j.pct
                }
              : j
          )
        )
      }
    }
    const off = window.solea.onInstallProgress((p) => {
      latest = p
      if (!raf) raf = requestAnimationFrame(flush)
    })
    return () => {
      off()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [t])

  useEffect(() => {
    if (!menuOpen) return
    const close = () => setMenuOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('click', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!shortcutCapture) return
    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setShortcutCapture(null)
        return
      }
      const accel = keyboardEventToAcceleratorString(e)
      if (!accel) return
      e.preventDefault()
      e.stopPropagation()
      const which = shortcutCapture
      const s = settingsRef.current
      const next: LauncherSettingsUI =
        which === 'open'
          ? { ...s, uiShortcutOpenSettings: accel }
          : which === 'news'
            ? { ...s, uiShortcutGoNews: accel }
            : { ...s, uiShortcutGoAccount: accel }
      if (
        new Set([next.uiShortcutOpenSettings, next.uiShortcutGoNews, next.uiShortcutGoAccount]).size !== 3
      ) {
        pushToast(t('settings.shortcutDuplicate'), 'error', 5000)
        setShortcutCapture(null)
        return
      }
      setSettings(next)
      void window.solea.saveSettings(serializeLauncherSettingsForIpc(next))
      setShortcutCapture(null)
    }
    window.addEventListener('keydown', onKeyDownCapture, true)
    return () => window.removeEventListener('keydown', onKeyDownCapture, true)
  }, [shortcutCapture, pushToast, t])

  useEffect(() => {
    if (screen !== 'app') return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (shortcutCapture) return
      const s = settingsRef.current
      if (acceleratorMatches(s.uiShortcutOpenSettings, e)) {
        e.preventDefault()
        tryLeaveSettings(() => {
          setPackSettingsPackId(null)
          setModpackSettingsReadyId(null)
          setSettingsTab('launcher')
          setView('settings')
        })
        return
      }
      if (acceleratorMatches(s.uiShortcutGoNews, e)) {
        e.preventDefault()
        tryLeaveSettings(() => {
          setPackSettingsPackId(null)
          setModpackSettingsReadyId(null)
          setView('news')
        })
        return
      }
      if (acceleratorMatches(s.uiShortcutGoAccount, e)) {
        e.preventDefault()
        const acc = activeAcc
        if (acc?.offline) return
        tryLeaveSettings(() => {
          setPackSettingsPackId(null)
          setModpackSettingsReadyId(null)
          setView('account')
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [screen, tryLeaveSettings, activeAcc?.offline, shortcutCapture])

  useEffect(() => {
    // Pas de cursor:wait global pendant install / MAJ / désinstall : la barre en bas indique l’état.
    // packMaintBusy seul ne doit pas figer le curseur (réinstall / désinstall avec progression).
    const busy = phase === 'busy'
    document.body.classList.toggle('solea-global-busy', busy)
    return () => document.body.classList.remove('solea-global-busy')
  }, [phase])

  const homeActivityLabels = useMemo(() => {
    const a = isModpackId(activeModpackId) ? modpackActivityById[activeModpackId] : undefined
    const fmt = (iso?: string | null) => {
      if (iso === null || iso === undefined || !String(iso).trim()) return null as string | null
      const d = new Date(iso)
      return Number.isNaN(d.getTime()) ? null : formatDate(d)
    }
    const lastLauncherUpdate = fmt(launcherMeta?.lastLauncherUpdatedAt ?? undefined)
    return { lastPlay: fmt(a?.lastPlayAt), lastLauncherUpdate }
  }, [activeModpackId, modpackActivityById, launcherMeta, formatDate])

  const portalRecentGames = useMemo(() => {
    const byId = new Map((allModpacksAction ?? []).map((p) => [p.id, p] as const))
    return recentGames.flatMap((g) => {
      if (!isModpackId(g.modpackId)) return []
      const pack = byId.get(g.modpackId)
      if (pack && (pack.needsInstall || pack.error)) return []
      const world = g.worldName?.trim()
      return [
        {
          key: `${g.modpackId}:${g.kind}:${g.worldFolder ?? ''}:${g.atMs}`,
          packId: g.modpackId,
          displayName: pack?.displayName ?? g.modpackId,
          logo: MODPACK_THEME[g.modpackId].sidebarIcon,
          worldLabel: world || t('portal.lastWorldNone')
        }
      ]
    })
  }, [allModpacksAction, recentGames, t])

  const portalSuggestions = useMemo(() => {
    return pickModpackSuggestions({
      packs: portalCarouselPacks,
      playHoursById,
      recentPackIds: recentGames.map((g) => g.modpackId),
      lastPlayAtById: Object.fromEntries(
        Object.entries(modpackActivityById).map(([id, rec]) => [
          id,
          (playHoursById[id] ?? 0) > 0 || recentGames.some((g) => g.modpackId === id)
            ? rec.lastPlayAt
            : undefined
        ])
      ),
      logoOf: (id) => MODPACK_THEME[id].sidebarIcon,
      wallpaperOf: (id) => MODPACK_THEME[id].wallpaper,
      limit: 4
    })
  }, [portalCarouselPacks, playHoursById, recentGames, modpackActivityById])

  const setNum = (key: keyof LauncherSettingsUI, v: string, allowNull = false) => {
    if (allowNull && v === '') {
      setSettings((s) => ({ ...s, [key]: null }))
      return
    }
    const n = parseInt(v, 10)
    if (!Number.isNaN(n)) setSettings((s) => ({ ...s, [key]: n }))
  }

  const setPackNum = (
    packId: ModpackIdUi,
    key: 'screenWidth' | 'screenHeight',
    v: string,
    allowNull = false
  ) => {
    setSettings((s) => {
      const cur = s.modpackProfiles[packId] ?? emptyPackProfile()
      let nextVal: number | null = cur[key]
      if (allowNull && v === '') nextVal = null
      else {
        const n = parseInt(v, 10)
        if (!Number.isNaN(n)) nextVal = n
      }
      return {
        ...s,
        modpackProfiles: {
          ...s.modpackProfiles,
          [packId]: { ...cur, [key]: nextVal }
        }
      }
    })
  }

  const patchPackProfile = (packId: ModpackIdUi, patch: Partial<ModpackGameProfileUI>) => {
    setSettings((s) => ({
      ...s,
      modpackProfiles: {
        ...s.modpackProfiles,
        [packId]: { ...(s.modpackProfiles[packId] ?? emptyPackProfile()), ...patch }
      }
    }))
  }

  const patchPackRamFromSliderGb = (packId: ModpackIdUi, gb: number) => {
    patchPackProfile(packId, allocGbToMinMaxStrings(gb))
  }

  const switchActiveAccount = async (uuid: string, options?: { refreshSkinKey?: boolean }) => {
    if (activeAcc?.uuid === uuid) return
    const acc = accounts.find((a) => a.uuid === uuid)
    if (!acc) return
    const r = await window.solea.setActiveAccount(uuid)
    if (!r.ok) return
    await loadAccounts()
    setMenuOpen(false)
    if (options?.refreshSkinKey) setAccountSkinKey((k) => k + 1)
    pushToast(
      t(acc.offline ? 'account.toastSwitchOffline' : 'account.toastSwitchMicrosoft', { name: acc.name }),
      'success',
      5200
    )
  }

  const onSelectAccount = (uuid: string) => void switchActiveAccount(uuid)

  const onRemoveAccount = async (uuid: string) => {
    await window.solea.removeAccount(uuid)
    setMenuOpen(false)
    setPortalAccountOpen(false)
    await loadAccounts()
    await refreshAuth()
  }

  const openAddAccountModal = () => {
    setAddAccountStep('pick')
    setAddAccountOfflineName('')
    setAddAccountErr(null)
    setAddAccountModalOpen(true)
  }

  const closeAddAccountModal = () => {
    if (addAccountBusy) return
    setAddAccountModalOpen(false)
    setAddAccountStep('pick')
    setAddAccountOfflineName('')
    setAddAccountErr(null)
  }

  const onAddAccount = () => {
    openAddAccountModal()
  }

  const handleAddAccountMicrosoft = async () => {
    if (addAccountBusy) return
    setAddAccountBusy(true)
    setPhase('busy')
    setAddAccountErr(null)
    try {
      const r = await window.solea.addAccount()
      if (r.ok) {
        await loadAccounts()
        setMenuOpen(false)
        setAddAccountModalOpen(false)
        setAddAccountStep('pick')
        pushToast(t('toast.accountAdded', { name: r.name }), 'success')
      } else if (r.reason !== 'cancelled') {
        pushToast(r.detail ?? t('toast.accountFail'), 'error')
      }
    } finally {
      setAddAccountBusy(false)
      setPhase('idle')
    }
  }

  const handleAddAccountOfflineSubmit = async () => {
    if (addAccountBusy) return
    const name = addAccountOfflineName.trim()
    setAddAccountBusy(true)
    setPhase('busy')
    setAddAccountErr(null)
    try {
      const r = await window.solea.addOfflineAccount(name)
      if (!r.ok) {
        setAddAccountErr(r.error)
        return
      }
      await loadAccounts()
      setMenuOpen(false)
      setAddAccountModalOpen(false)
      setAddAccountStep('pick')
      setAddAccountOfflineName('')
      pushToast(t('toast.accountAdded', { name }), 'success')
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      setAddAccountErr(t('login.offlineSaveFailed', { detail }))
    } finally {
      setAddAccountBusy(false)
      setPhase('idle')
    }
  }

  const persistDownloadRecent = useCallback((next: PortalDownloadRecent[]) => {
    const clipped = next.slice(0, 20)
    setDownloadRecent(clipped)
    try {
      localStorage.setItem(DOWNLOAD_RECENT_KEY, JSON.stringify(clipped))
    } catch {
      /* ignore */
    }
  }, [])

  const pumpDownloadQueue = useCallback(async () => {
    if (downloadPumpRef.current) return
    if (packMaintBusyRef.current) return
    if (installBusyRef.current && !activeDownloadJobIdRef.current) return
    if (downloadJobsRef.current.some((j) => j.status === 'running' || j.status === 'paused')) return
    const next = downloadJobsRef.current.find((j) => j.status === 'queued')
    if (!next) return

    downloadPumpRef.current = true
    activeDownloadJobIdRef.current = next.jobId
    installBusyRef.current = true
    setDownloadJobs((prev) =>
      prev.map((j) =>
        j.jobId === next.jobId
          ? { ...j, status: 'running', pct: 0, line: t('install.prepare'), error: undefined }
          : j
      )
    )
    setInstallUiMode('install')
    setPhase('installing')
    setInstallPct(0)
    setInstallLine(t('install.prepare'))
    setInstallIndeterminate(false)

    try {
      void window.solea.setModpackInstallPaused(false)
      const r = await window.solea.installModpackPack(next.packId)
      const finishedAt = Date.now()
      const recentEntry: PortalDownloadRecent = {
        id: `${next.jobId}-done`,
        packId: next.packId,
        packName: next.packName,
        kind: next.kind,
        finishedAt,
        ok: Boolean(r.ok)
      }
      persistDownloadRecent([recentEntry, ...downloadRecentRef.current])
      setDownloadJobs((prev) => prev.filter((j) => j.jobId !== next.jobId))
      if (r.ok) {
        setWarmupPending(next.packId as ModpackIdUi)
        pushToast(t('toast.installDone'), 'success')
        void playUiSound('install', uiSoundPrefs)
        void refreshAllModpacksAction()
        void refreshModpackActivity()
      } else {
        pushToast(r.error, 'error')
      }
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      persistDownloadRecent([
        {
          id: `${next.jobId}-fail`,
          packId: next.packId,
          packName: next.packName,
          kind: next.kind,
          finishedAt: Date.now(),
          ok: false
        },
        ...downloadRecentRef.current
      ])
      setDownloadJobs((prev) => prev.filter((j) => j.jobId !== next.jobId))
      pushToast(detail, 'error')
    } finally {
      setPhase('idle')
      setInstallIndeterminate(false)
      installBusyRef.current = false
      activeDownloadJobIdRef.current = null
      downloadPumpRef.current = false
      void window.solea.setModpackInstallPaused(false)
    }
  }, [t, pushToast, uiSoundPrefs, persistDownloadRecent, refreshAllModpacksAction, refreshModpackActivity])

  useEffect(() => {
    if (phase !== 'idle' || packMaintBusy) return
    void pumpDownloadQueue()
  }, [phase, packMaintBusy, downloadJobs, pumpDownloadQueue])

  const enqueueInstallModpack = useCallback(
    (packId: ModpackIdUi, kind?: 'install' | 'update') => {
      const row = allModpacksAction?.find((p) => p.id === packId)
      const inferred: 'install' | 'update' =
        kind ??
        ((row?.needsUpdate || row?.needsVersionChange) && !row?.needsInstall ? 'update' : 'install')
      const packName = modpacksList.find((m) => m.id === packId)?.displayName ?? packId

      const dup = downloadJobsRef.current.find(
        (j) =>
          j.packId === packId &&
          (j.status === 'queued' || j.status === 'running' || j.status === 'paused')
      )
      if (dup) {
        pushToast(t('portal.downloads.alreadyQueued', { name: packName }), 'info', 3200)
        setDownloadsOpen(true)
        return
      }

      const job: PortalDownloadJob = {
        jobId: `${packId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        packId,
        packName,
        kind: inferred,
        status: 'queued',
        pct: 0,
        line: ''
      }
      setDownloadJobs((prev) => [...prev, job])
      const busy =
        installBusyRef.current ||
        downloadJobsRef.current.some((j) => j.status === 'running' || j.status === 'paused')
      if (busy) {
        pushToast(t('portal.downloads.addedToQueue', { name: packName }), 'info', 3200)
      }
    },
    [allModpacksAction, modpacksList, pushToast, t]
  )

  const installModpackForId = async (packId: ModpackIdUi) => {
    enqueueInstallModpack(packId)
  }

  const onPauseDownloadJob = useCallback(async (jobId: string) => {
    const job = downloadJobsRef.current.find((j) => j.jobId === jobId)
    if (!job || job.status !== 'running') return
    await window.solea.setModpackInstallPaused(true)
    setDownloadJobs((prev) =>
      prev.map((j) => (j.jobId === jobId ? { ...j, status: 'paused' } : j))
    )
  }, [])

  const onResumeDownloadJob = useCallback(async (jobId: string) => {
    const job = downloadJobsRef.current.find((j) => j.jobId === jobId)
    if (!job || job.status !== 'paused') return
    await window.solea.setModpackInstallPaused(false)
    setDownloadJobs((prev) =>
      prev.map((j) => (j.jobId === jobId ? { ...j, status: 'running' } : j))
    )
  }, [])

  const onRemoveQueuedDownload = useCallback((jobId: string) => {
    setDownloadJobs((prev) => prev.filter((j) => !(j.jobId === jobId && j.status === 'queued')))
  }, [])

  const onInstall = async () => {
    void playUiSound('click', uiSoundPrefs)
    await installModpackForId(activeModpackId)
  }

  const clearFakeInstallSimulation = useCallback(() => {
    if (fakeInstallIntervalRef.current != null) {
      clearInterval(fakeInstallIntervalRef.current)
      fakeInstallIntervalRef.current = null
    }
    fakeInstallActiveRef.current = false
  }, [])

  const runFakeInstallSimulation = useCallback(
    (kind: 'install' | 'update' | 'download', opts?: { fromDebug?: boolean }) => {
      if (!opts?.fromDebug && !testMode) return
      if (phase !== 'idle' || launchPhase !== 'idle') return
      if (installBusyRef.current) return
      clearFakeInstallSimulation()
      fakeInstallActiveRef.current = true
      setInstallUiMode(kind === 'download' ? 'download' : 'install')
      setPhase('installing')
      setInstallPct(0)
      const prepareLine =
        kind === 'install'
          ? t('debug.fakePrepareInstall')
          : kind === 'download'
            ? t('debug.fakePrepareDownload')
            : t('debug.fakePrepareUpdate')
      setInstallLine(prepareLine)
      let step = 0
      const maxSteps = 52
      fakeInstallIntervalRef.current = window.setInterval(() => {
        step++
        const pct = Math.min(100, Math.round((step / maxSteps) * 100))
        setInstallPct(pct)
        if (step <= 4) {
          setInstallLine(prepareLine)
        } else {
          const progress = (step - 4) / (maxSteps - 4)
          const idx = Math.min(
            FAKE_INSTALL_DEBUG_FILES.length - 1,
            Math.floor(progress * FAKE_INSTALL_DEBUG_FILES.length)
          )
          setInstallLine(FAKE_INSTALL_DEBUG_FILES[idx]!)
        }
        if (step >= maxSteps) {
          clearFakeInstallSimulation()
          setPhase('idle')
          setInstallPct(0)
          setInstallLine('')
          setInstallUiMode('install')
          pushToast(
            t(kind === 'download' ? 'debug.fakeDownloadDone' : 'debug.fakeInstallDone'),
            'info',
            3200
          )
        }
      }, 80)
    },
    [testMode, phase, launchPhase, clearFakeInstallSimulation, t, pushToast]
  )

  useEffect(() => {
    const off = window.solea.onDebugFakeInstall((kind) => {
      if (kind === 'setup') {
        setView('home')
        setFakeSetupOpen(true)
        return
      }
      setView('home')
      runFakeInstallSimulation(kind, { fromDebug: true })
    })
    return off
  }, [runFakeInstallSimulation])

  useEffect(() => {
    return () => {
      if (fakeInstallIntervalRef.current != null) {
        clearInterval(fakeInstallIntervalRef.current)
        fakeInstallIntervalRef.current = null
      }
      fakeInstallActiveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (view !== 'home' && fakeInstallActiveRef.current) {
      if (fakeInstallIntervalRef.current != null) {
        clearInterval(fakeInstallIntervalRef.current)
        fakeInstallIntervalRef.current = null
      }
      fakeInstallActiveRef.current = false
      setPhase('idle')
      setInstallPct(0)
      setInstallLine('')
      setInstallIndeterminate(false)
    }
  }, [view])

  const onCheckModrinthUpdate = async () => {
    if (checkUpdateBusy || launchPhase !== 'idle') return
    if (!isModpackId(activeModpackId)) return
    setCheckUpdateBusy(true)
    try {
      await refreshAllModpacksAction({ force: true })
      const info = await window.solea.getModpackActionInfo()
      if (info.error) {
        pushToast(info.error, 'error')
        return
      }
      if (settings.modpackFollowLatest?.[activeModpackId] === false) {
        pushToast(t('settings.packFollowLatestPinned'), 'info', 4200)
        return
      }
      if (info.needsInstall || info.needsUpdate || info.needsVersionChange) {
        pushToast(t('home.checkUpdateApplying'), 'info', 5200)
        enqueueInstallModpack(
          activeModpackId,
          (info.needsUpdate || info.needsVersionChange) && !info.needsInstall ? 'update' : 'install'
        )
        return
      }
      pushToast(t('home.checkUpdateUpToDate'), 'success', 4200)
    } finally {
      setCheckUpdateBusy(false)
    }
  }

  const executeReinstallModpack = async (packId: ModpackIdUi, preserve: ReinstallPreserveOptions) => {
    setPackMaintBusy(true)
    setInstallUiMode('install')
    setPhase('installing')
    setInstallPct(0)
    setInstallLine(t('install.reinstall'))
    try {
      const r = await window.solea.reinstallModpack(packId, preserve)
      if (!r.ok) {
        pushToast(r.error, 'error')
        return
      }
      setWarmupPending(packId)
      pushToast(t('toast.reinstalled'), 'success')
      void playUiSound('install', uiSoundPrefs)
      void refreshAllModpacksAction()
      void refreshModpackActivity()
    } finally {
      setPhase('idle')
      setPackMaintBusy(false)
      setInstallIndeterminate(false)
    }
  }

  const executeUninstallModpack = async (packId: ModpackIdUi) => {
    setPackMaintBusy(true)
    setInstallUiMode('uninstall')
    setPhase('uninstalling')
    setInstallPct(0)
    setInstallIndeterminate(true)
    setInstallLine(t('uninstall.scanning'))
    try {
      const r = await window.solea.uninstallModpack(packId)
      if (!r.ok) {
        pushToast(r.error, 'error')
        return
      }
      consumeWarmupPending(packId)
      pushToast(t('toast.uninstalled'), 'success')
      void refreshAllModpacksAction()
    } finally {
      setPackMaintBusy(false)
      setPhase('idle')
      setInstallLine('')
      setInstallPct(0)
      setInstallIndeterminate(false)
    }
  }

  const onReinstallModpack = (packId: ModpackIdUi) => {
    setPackMaintConfirm({ kind: 'reinstall', packId })
  }

  const onUninstallModpack = (packId: ModpackIdUi) => {
    setPackMaintConfirm({ kind: 'uninstall', packId })
  }

  const runInstancePathApply = async (mode: 'move' | 'reinstall') => {
    if (!instancePathConfirm) return
    const { packId, parentPath } = instancePathConfirm
    setInstancePathBusy(true)
    const r = await window.solea.applyInstanceParentPath({ modpackId: packId, parentPath, mode })
    setInstancePathBusy(false)
    if (!r.ok) {
      pushToast(r.error, 'error')
      return
    }
    setInstancePathConfirm(null)
    setInstancePathUiPreview(null)
    void window.solea
      .getSettings()
      .then((s) => setSettings(normalizeLauncherSettingsUi(s as LauncherSettingsUI)))
    void refreshAllModpacksAction()
    pushToast(t('settings.instancePathSaved'), 'success')
  }

  const onPickInstanceInstallFolder = async () => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) return
    const packId = modpackSettingsReadyId
    const pick = await window.solea.pickInstanceParentFolder()
    if (!pick.ok) return
    const preview = await window.solea.getInstancePathPreview(packId, pick.path)
    if (!preview.valid) {
      pushToast(preview.error ?? t('settings.instancePathConflict'), 'error')
      return
    }
    if (preview.oldRoot === preview.newRoot) {
      pushToast(t('settings.instancePathNoChange'), 'info')
      return
    }
    const det = await window.solea.getModpackInstanceDetails(packId)
    const needsInstancePathModal =
      det.folderExists && (det.installed || (det.sizeBytes != null && det.sizeBytes > 0))
    if (needsInstancePathModal) {
      setInstancePathUiPreview({ parentPath: pick.path, resolvedRoot: preview.newRoot })
      setInstancePathConfirm({ packId, parentPath: pick.path, newRootPreview: preview.newRoot })
      return
    }
    setInstancePathUiPreview({ parentPath: pick.path, resolvedRoot: preview.newRoot })
    setInstancePathBusy(true)
    const r = await window.solea.applyInstanceParentPath({
      modpackId: packId,
      parentPath: pick.path,
      mode: 'move'
    })
    setInstancePathBusy(false)
    if (!r.ok) {
      setInstancePathUiPreview(null)
      pushToast(r.error, 'error')
      return
    }
    setInstancePathUiPreview(null)
    void window.solea
      .getSettings()
      .then((s) => setSettings(normalizeLauncherSettingsUi(s as LauncherSettingsUI)))
    void refreshAllModpacksAction()
    pushToast(t('settings.instancePathSaved'), 'success')
  }

  const onResetInstanceInstallFolder = async () => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) return
    const packId = modpackSettingsReadyId
    const preview = await window.solea.getInstancePathPreview(packId, null)
    if (!preview.valid) {
      pushToast(preview.error ?? t('settings.instancePathConflict'), 'error')
      return
    }
    if (preview.oldRoot === preview.newRoot) {
      pushToast(t('settings.instancePathNoChange'), 'info')
      return
    }
    const det = await window.solea.getModpackInstanceDetails(packId)
    const needsInstancePathModal =
      det.folderExists && (det.installed || (det.sizeBytes != null && det.sizeBytes > 0))
    if (needsInstancePathModal) {
      setInstancePathUiPreview({ parentPath: null, resolvedRoot: preview.newRoot })
      setInstancePathConfirm({ packId, parentPath: null, newRootPreview: preview.newRoot })
      return
    }
    setInstancePathUiPreview({ parentPath: null, resolvedRoot: preview.newRoot })
    setInstancePathBusy(true)
    const r = await window.solea.applyInstanceParentPath({ modpackId: packId, parentPath: null, mode: 'move' })
    setInstancePathBusy(false)
    if (!r.ok) {
      setInstancePathUiPreview(null)
      pushToast(r.error, 'error')
      return
    }
    setInstancePathUiPreview(null)
    void window.solea
      .getSettings()
      .then((s) => setSettings(normalizeLauncherSettingsUi(s as LauncherSettingsUI)))
    void refreshAllModpacksAction()
    pushToast(t('settings.instancePathSaved'), 'success')
  }

  const onCacheClearConfirmResolved = () => {
    if (!cacheClearConfirm) return
    const kind = cacheClearConfirm
    setCacheClearConfirm(null)
    const cacheKey = kind === 'launcher' ? 'launcherCaches' : 'launcherLogs'
    void window.solea.clearCache(cacheKey).then((r) => {
      if (r.ok) {
        const msg =
          cacheKey === 'launcherCaches' && r.partialDisk
            ? t('settings.cacheFreedPartial', { n: formatBytes(r.freedBytes) })
            : t('settings.cacheFreed', { n: formatBytes(r.freedBytes) })
        pushToast(msg, cacheKey === 'launcherCaches' && r.partialDisk ? 'info' : 'success')
        void window.solea.getCacheStats().then(setCacheStats)
      } else pushToast(r.error, 'error')
    })
  }

  const onMemoryClearConfirmResolved = () => {
    setMemoryClearOpen(false)
    void window.solea.clearLauncherMemory().then((r) => {
      if (r.ok) {
        pushToast(t('settings.memoryClearedToast'), 'success')
        void refreshModpackActivity()
      } else pushToast(r.error, 'error')
    })
  }

  const bumpSettingsDebugTap = useCallback(() => {
    const r = settingsDebugTapRef.current
    const now = Date.now()
    if (now > r.until) r.n = 0
    r.n += 1
    r.until = now + SETTINGS_DEBUG_WINDOW_MS
    if (r.n < SETTINGS_DEBUG_TAPS) return
    r.n = 0
    void window.solea.openDebugWindow().catch((err) => {
      pushToast(err instanceof Error ? err.message : String(err), 'error')
    })
  }, [pushToast])

  const onLaunchOrClose = async () => {
    if (launchPhase === 'running') {
      await window.solea.stopGame()
      setLaunchPhase('idle')
      return
    }
    if (launchPhase === 'launching') return
    if (launchBusyRef.current) return
    launchBusyRef.current = true
    const packForWarmup = activeModpackId
    const warmupEligible = isModpackId(packForWarmup) && peekWarmupPending(packForWarmup)
    if (warmupEligible) {
      pushToast(t('home.firstLaunchWarmup'), 'info', 14_000)
    }
    setLaunchPhase('launching')
    void playUiSound('launch', uiSoundPrefs)
    try {
      const r = await window.solea.launch()
      if (!r.ok) {
        setLaunchPhase('idle')
        pushToast(r.error, 'error')
        return
      }
      if (warmupEligible) consumeWarmupPending(packForWarmup)
      setLaunchPhase('running')
      void refreshModpackActivity()
    } finally {
      launchBusyRef.current = false
    }
  }

  const onPlayRecent = (packId: string) => {
    if (!isModpackId(packId)) return
    tryLeaveSettings(async () => {
      await runSelectModpack(packId)
      await onLaunchOrClose()
    })
  }

  const onSettingsVerify = async () => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) return
    setSettingsVerifyResult(null)
    const r = await window.solea.verifyModpackFor(modpackSettingsReadyId)
    if (r.ok) {
      setSettingsVerifyResult({ ok: true })
      return
    }
    setSettingsVerifyResult({
      ok: false,
      reason: r.reason,
      detail: r.detail,
      paths: r.paths
    })
    if (r.reason !== 'extra_mod') pushToast(r.detail ?? r.reason, 'error')
  }

  const onSettingsVerifyRepair = () => {
    if (!modpackSettingsReadyId || !isModpackId(modpackSettingsReadyId)) return
    const row = allModpacksAction?.find((p) => p.id === modpackSettingsReadyId)
    if (row?.needsInstall || row?.needsUpdate) {
      void installModpackForId(modpackSettingsReadyId)
      return
    }
    onReinstallModpack(modpackSettingsReadyId)
  }

  const buildReportBody = useCallback(async () => {
    const paths = await window.solea.getPaths()
    const catLabel =
      reportScope === 'launcher'
        ? t(`home.report.catLauncher.${reportCategory}`)
        : t(`home.report.cat.${reportCategory}`)
    const instLabel =
      modpacksList.find((m) => m.id === reportModpackId)?.displayName ?? reportModpackId
    const scopeLine =
      reportScope === 'launcher'
        ? `**${t('home.report.md.scope')}:** ${t('home.report.scopeLauncher')}`
        : `**${t('home.report.md.scope')}:** ${t('home.report.scopeInstance')}`
    const instanceLine =
      reportScope === 'launcher'
        ? `**${t('home.report.md.instance')}:** ${t('home.report.md.instanceNA')}`
        : `**${t('home.report.md.instance')}:** ${instLabel} (\`${reportModpackId}\`)`
    const lines = [
      '## Solea Pixel — Report',
      scopeLine,
      instanceLine,
      `**${t('home.report.md.category')}:** ${catLabel}`,
      '',
      reportDetails.trim() || '(no details)',
      ''
    ]
    if (reportIncludeTech) {
      lines.push(
        '---',
        `**Launcher:** ${launcherVersion.trim() || LAUNCHER_VERSION_DISPLAY}`,
        `**UI pack (context):** ${modpackName} (${activeModpackId})`,
        `**OS:** ${navigator.userAgent}`
      )
      if (reportScope === 'instance') {
        lines.push(`**Modrinth:** ${paths.homeLinks?.modrinthUrl ?? '—'}`)
      }
    }
    return lines.join('\n')
  }, [
    reportScope,
    reportCategory,
    reportDetails,
    reportIncludeTech,
    launcherVersion,
    modpackName,
    activeModpackId,
    reportModpackId,
    modpacksList,
    t
  ])

  /** Pas de webhook report branché : ouvrir Discord pour signaler. */
  const openReportOnDiscord = () => {
    void window.solea.openExternalUrl(DISCORD_INVITE_URL)
  }

  const copyReportToClipboard = async () => {
    try {
      const body = await buildReportBody()
      await navigator.clipboard.writeText(body)
      pushToast(t('home.report.copied'), 'success')
    } catch {
      pushToast(t('home.report.clipboardFail'), 'error')
    }
  }

  const sendReportDiscord = async () => {
    setReportSending(true)
    try {
      const body = await buildReportBody()
      const r = await window.solea.submitReportDiscordWebhook(body)
      if (r.ok) {
        pushToast(t('home.report.sent'), 'success')
        setReportModalOpen(false)
      } else if (r.error === 'no_webhook_env') {
        pushToast(t('home.report.sendDisabled'), 'info')
      } else {
        pushToast(t('home.report.sendFail', { detail: r.error }), 'error')
      }
    } finally {
      setReportSending(false)
    }
  }

  const onCheckUpdates = async () => {
    const r = await window.solea.checkForUpdates()
    if (!r.started) {
      pushToast(t('updater.devSkip'), 'info')
      return
    }
    manualUpdateCheckRef.current = true
    pushToast(t('updater.checking'), 'info', 2800)
  }

  const persistPackVersionPolicy = async (
    packId: ModpackIdUi,
    followLatest: boolean,
    pinnedVersionId: string | null
  ) => {
    const nextFollow = { ...(settings.modpackFollowLatest ?? {}) }
    const nextPin = { ...(settings.modpackPinnedVersionId ?? {}) }
    if (followLatest) {
      delete nextFollow[packId]
      delete nextPin[packId]
    } else {
      nextFollow[packId] = false
      if (pinnedVersionId) nextPin[packId] = pinnedVersionId
      else delete nextPin[packId]
    }
    setSettings((s) => ({
      ...s,
      modpackFollowLatest: nextFollow,
      modpackPinnedVersionId: nextPin
    }))
    const r = await window.solea.saveSettings({
      modpackFollowLatest: nextFollow,
      modpackPinnedVersionId: nextPin
    })
    // Les cartes complètes remplacent l’état disque : une clé absente revient au défaut (suivre les mises à jour).
    if (!r.ok) {
      pushToast(r.error, 'error')
      return false
    }
    settingsRef.current = {
      ...settingsRef.current,
      modpackFollowLatest: nextFollow,
      modpackPinnedVersionId: nextPin
    }
    if (settingsBaselineRef.current) {
      settingsBaselineRef.current = {
        ...settingsBaselineRef.current,
        modpackFollowLatest: nextFollow,
        modpackPinnedVersionId: nextPin
      }
    }
    await refreshAllModpacksAction({ force: true })
    return true
  }

  const onTogglePackFollowLatest = async (packId: ModpackIdUi, followLatest: boolean) => {
    const row = allModpacksAction?.find((p) => p.id === packId)
    const pinned = followLatest
      ? null
      : settings.modpackPinnedVersionId?.[packId] || row?.installedVersionId || null
    await persistPackVersionPolicy(packId, followLatest, pinned)
  }

  const onInstallPinnedPackVersion = async (packId: ModpackIdUi) => {
    const versionId = packVersionDraft.trim()
    if (!versionId) return
    const saved = await persistPackVersionPolicy(packId, false, versionId)
    if (!saved) return
    const row = allModpacksAction?.find((p) => p.id === packId)
    if (row?.installedVersionId === versionId && !row.needsInstall) {
      pushToast(t('settings.packVersionSaved'), 'success')
      return
    }
    closePackSettingsModal()
    enqueueInstallModpack(packId, row?.needsInstall ? 'install' : 'update')
  }

  const saveAllSettings = async () => {
    setSettingsFb(null)
    const r = await window.solea.saveSettings(serializeLauncherSettingsForIpc(settings))
    if (r.ok) {
      settingsBaselineRef.current = cloneLauncherSettings(settings)
      pushToast(t('settings.saveApplied'), 'success')
    } else {
      pushToast(r.error, 'error')
      setSettingsFb({ text: r.error, ok: false })
    }
  }

  const resetAllSettings = async () => {
    const r = await window.solea.resetSettings()
    if (r.ok) {
      const s = await window.solea.getSettings()
      setSettings(normalizeLauncherSettingsUi(s as LauncherSettingsUI))
      settingsBaselineRef.current = cloneLauncherSettings(s)
      setSettingsFb({ text: t('settings.resetOk'), ok: true })
    } else setSettingsFb({ text: r.error, ok: false })
  }

  const openSettingsResetTabConfirm = () => {
    if (packSettingsPackId && isModpackId(packSettingsPackId)) {
      setSettingsResetConfirm(packSettingsPackId)
      return
    }
    if (settingsTab === 'launcher') {
      setSettingsResetConfirm('launcher-tab')
    }
  }

  const closePackSettingsModal = () => {
    tryLeaveSettings(() => {
      setPackSettingsPackId(null)
      setModpackSettingsReadyId(null)
    })
  }

  const handleConfirmSettingsReset = async () => {
    const kind = settingsResetConfirm
    setSettingsResetConfirm(null)
    if (!kind) return
    if (kind === 'all') {
      await resetAllSettings()
      return
    }
    if (kind === 'launcher-tab') {
      setSettings((s) => applyLauncherTabDefaults(s))
      pushToast(t('settings.resetTabToast'), 'info')
      return
    }
    if (isModpackId(kind)) {
      setSettings((s) => applyModpackTabDefaults(s, kind))
      pushToast(t('settings.resetTabToast'), 'info')
    }
  }

  const settingsResetTabDisabled =
    Boolean(packSettingsPackId) &&
    isModpackId(packSettingsPackId!) &&
    modpackSettingsReadyId !== packSettingsPackId

  const settingsUnsavedSections = useMemo(() => {
    if (!settingsUnsavedOpen) return []
    const b = settingsBaselineRef.current
    if (!b) return []
    return buildUnsavedSettingsSections(b, settings, modpacksList, t)
  }, [settingsUnsavedOpen, settings, modpacksList, t])

  const handleUnsavedSave = async () => {
    setSettingsUnsavedBusy(true)
    setSettingsFb(null)
    const r = await window.solea.saveSettings(serializeLauncherSettingsForIpc(settingsRef.current))
    setSettingsUnsavedBusy(false)
    if (!r.ok) {
      pushToast(r.error, 'error')
      setSettingsFb({ text: r.error, ok: false })
      return
    }
    settingsBaselineRef.current = cloneLauncherSettings(settingsRef.current)
    pushToast(t('settings.saveApplied'), 'success')
    setSettingsUnsavedOpen(false)
    const fn = pendingNavRef.current
    pendingNavRef.current = null
    await fn?.()
  }

  const handleUnsavedDiscard = () => {
    const b = settingsBaselineRef.current
    if (b) setSettings(cloneLauncherSettings(b))
    setSettingsUnsavedOpen(false)
    const fn = pendingNavRef.current
    pendingNavRef.current = null
    void fn?.()
  }

  useFocusTrap(reportModalOpen, reportModalRef, {
    onEscape: () => setReportModalOpen(false)
  })

  useFocusTrap(addAccountModalOpen, addAccountModalRef, {
    onEscape: () => {
      if (!addAccountBusy) closeAddAccountModal()
    }
  })

  useFocusTrap(settingsResetConfirm !== null, settingsResetModalRef, {
    onEscape: () => setSettingsResetConfirm(null)
  })

  const homePackReadyA11y =
    view === 'home' &&
    !modpackUi.loading &&
    !modpackUi.error &&
    !modpackUi.needsInstall &&
    !modpackUi.needsUpdate &&
    !modpackUi.needsVersionChange &&
    launchPhase === 'idle'

  const shellFooterLegalName = displayView === 'home' ? modpackName : t('home.footerProductName')

  if (screen === 'boot') {
    return (
      <div className="app-chrome">
        <div className="app-chrome-body">
          <TitleBar />
          <div className="app-fill">
          <div
            className="boot-screen boot-screen--splash"
            style={{
              backgroundImage: `url(${bootSplashUrl})`
            }}
          >
            <div className="boot-screen-inner boot-screen-inner--splash">
              <div className="boot-progress-wrap boot-progress-wrap--splash">
                <div
                  className="boot-progress-track boot-progress-track--pixel"
                  role="progressbar"
                  aria-valuenow={Math.round(bootProgress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={formatPercent(Math.round(bootProgress))}
                  aria-label={t('boot.aria')}
                >
                  <div className="boot-progress-fill" style={{ width: `${bootProgress}%` }} />
                  <div className="boot-progress-glow" aria-hidden style={{ width: `${bootProgress}%` }} />
                </div>
                <div className="boot-progress-segments" aria-hidden>
                  {Array.from({ length: 12 }, (_, i) => (
                    <span
                      key={i}
                      className={`boot-progress-segment${bootProgress >= ((i + 1) / 12) * 100 ? ' is-lit' : ''}`}
                    />
                  ))}
                </div>
              </div>
              <span className="boot-progress-label boot-progress-label--splash" aria-live="polite">
                <span className="boot-progress-label-text">
                  {t('boot.loadingBase')}
                  {reduceMotionEffective ? '…' : '.'.repeat(bootDots)}
                </span>
                <span className="boot-progress-pct" aria-hidden>
                  {formatPercent(Math.round(bootProgress))}
                </span>
              </span>
            </div>
          </div>
        </div>
        </div>
      </div>
    )
  }

  if (screen === 'login') {
    return (
      <div className="app-chrome">
        <div className="app-chrome-body">
          <TitleBar />
          <div className="app-fill">
          <LoginGate
            onLoggedIn={() => {
              setScreen('app')
              setView('news')
            }}
            onPersistLocale={(l) => setSettings((s) => ({ ...s, uiLanguage: l }))}
          />
        </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="app-chrome app-chrome--v3"
      data-app-view={view}
      data-ui-v3="1"
      data-home-card={settings.uiHomeCardVariant === 'classic' ? 'classic' : 'studio'}
    >
      {uiGlassBackdrop ? (
        <div
          className="app-chrome-wallpaper"
          style={{ backgroundImage: `url(${chromeWallpaperUrl})` }}
          aria-hidden
        />
      ) : null}
      <div className="app-chrome-body">
        <TitleBar
          showFloatingTitle={view === 'home' && isModpackId(activeModpackId)}
          appView={view}
          portalSection={view === 'news' ? portalSection : undefined}
        />
        <div className="app-fill">
    <div
      className="shell shell--portal shell--v3"
      data-ui-v3="1"
      data-home-card={settings.uiHomeCardVariant === 'classic' ? 'classic' : 'studio'}
    >
      <PortalChrome
        t={t}
        hidden={view === 'settings'}
        accountOpen={portalAccountOpen}
        onToggleAccount={() => setPortalAccountOpen((o) => !o)}
        onCloseAccount={() => setPortalAccountOpen(false)}
        onOpenSettings={() => {
          setPortalAccountOpen(false)
          setFakeSetupOpen(false)
          tryLeaveSettings(() => {
            setPackSettingsPackId(null)
            setModpackSettingsReadyId(null)
            setSettingsTab('launcher')
            setView('settings')
            bumpSettingsDebugTap()
          })
        }}
        onOpenSkins={() => {
          if (activeAcc?.offline) return
          setPortalAccountOpen(false)
          tryLeaveSettings(() => {
            setPackSettingsPackId(null)
            setModpackSettingsReadyId(null)
            setView('account')
          })
        }}
        onOpenCaptures={() => {
          setPortalAccountOpen(false)
          tryLeaveSettings(() => {
            setPackSettingsPackId(null)
            setModpackSettingsReadyId(null)
            setView('screenshots')
          })
        }}
        onOpenDownloads={() => {
          setPortalAccountOpen(false)
          setDownloadsOpen(true)
        }}
        onBack={() => {
          void playUiSound('back', uiSoundPrefs)
          setPortalAccountOpen(false)
          setView('news')
        }}
        settingsActive={view === 'settings'}
        skinsActive={view === 'account'}
        capturesActive={view === 'screenshots'}
        downloadsActive={downloadsOpen}
        downloadsBadge={
          downloadJobs.filter(
            (j) => j.status === 'queued' || j.status === 'running' || j.status === 'paused'
          ).length
        }
        activeName={activeAcc?.name ?? t('home.profileFallback')}
        activeHead={
          <SkinHead
            uuid={activeAcc?.uuid}
            offline={activeAcc?.offline}
            sizePx={42}
          />
        }
        accounts={accounts}
        activeUuid={activeAcc?.uuid}
        renderHead={(a, sizePx) => (
          <SkinHead uuid={a.uuid} offline={a.offline} sizePx={sizePx} />
        )}
        onSelectAccount={(uuid) => void onSelectAccount(uuid)}
        onAddAccount={() => void onAddAccount()}
        onRemoveAccount={(uuid) => void onRemoveAccount(uuid)}
        hideAccount={Boolean(activeAcc?.offline) && accounts.length === 0}
        hideSkins={Boolean(activeAcc?.offline)}
        showPackSearch={view === 'news' && portalSection === 'carousel'}
        packSearchQuery={portalPackSearchQuery}
        onPackSearchQueryChange={setPortalPackSearchQuery}
        onPackSearchDismiss={() => setPortalPackSearchQuery('')}
      />

      <div
        className={`shell-main ${
          displayView === 'settings' || displayView === 'account' ? 'settings-mode' : ''
        } ${displayView === 'news' || displayView === 'screenshots' ? 'shell-main-news' : ''} ${
          displayView === 'home' && isModpackId(activeModpackId)
            ? MODPACK_THEME[activeModpackId].themeClass
            : ''
        } ${packSwitching && displayView === 'home' ? 'pack-switching' : ''}`}
      >
        {(displayView === 'home' && isModpackId(activeModpackId)) ||
        displayView === 'news' ||
        displayView === 'screenshots' ? (
          <div
            className={`shell-main-wallpaper${packSwitching ? ' shell-main-wallpaper--switching' : ''}`}
            style={{
              backgroundImage: `url(${
                displayView === 'home' && isModpackId(activeModpackId)
                  ? MODPACK_THEME[activeModpackId].wallpaper
                  : NEWS_WALLPAPER
              })`
            }}
            aria-hidden
          />
        ) : null}
        <div
          key={displayView}
          className={`shell-view-shell shell-view-shell--${
            viewPhase === 'exit' ? 'exit' : viewPhase === 'enter' ? 'enter' : 'idle'
          }`}
          data-shell-view={displayView}
        >
        {displayView === 'home' && isModpackId(activeModpackId) && (
          <PortalPackPage
            t={t}
            title={modpackName}
            description={t(MODPACK_HOME_LEAD_KEY[activeModpackId])}
            wallpaper={MODPACK_THEME[activeModpackId].wallpaper}
            banner={MODPACK_THEME[activeModpackId].banner}
            versionLabel={LAUNCHER_VERSION_DISPLAY}
            footerLegal={t('home.footer', { name: shellFooterLegalName })}
            reduceMotion={reduceMotionEffective}
            refreshBusy={checkUpdateBusy}
            showCheckUpdate={
              !modpackUi.loading &&
              !modpackUi.needsInstall &&
              !modpackUi.error &&
              settings.modpackFollowLatest?.[activeModpackId] !== false
            }
            showLaunchConsole={launchPhase === 'launching'}
            onOpenLaunchConsole={() => void window.solea.openGameLogWindow()}
            downloadsBadge={
              downloadJobs.filter(
                (j) => j.status === 'queued' || j.status === 'running' || j.status === 'paused'
              ).length
            }
            onBack={() => {
              void playUiSound('back', uiSoundPrefs)
              if (packSettingsPackId) {
                closePackSettingsModal()
                return
              }
              setPortalSection('carousel')
              setView('news')
            }}
            onPackSettings={() => {
              setPackSettingsPackId(activeModpackId)
            }}
            onOpenDownloads={() => setDownloadsOpen(true)}
            onRefresh={() => void onCheckModrinthUpdate()}
            debugSlot={
              testMode ? (
                <div className="home-debug-fake-install" role="region" aria-label={t('debug.fakeHomeAria')}>
                  <button
                    type="button"
                    className="btn-muted home-debug-fake-install__btn portal-rift-hover"
                    disabled={phase !== 'idle' || launchPhase !== 'idle'}
                    onClick={() => runFakeInstallSimulation('install')}
                  >
                    {t('debug.fakeHomeInstall')}
                  </button>
                  <button
                    type="button"
                    className="btn-muted home-debug-fake-install__btn portal-rift-hover"
                    disabled={phase !== 'idle' || launchPhase !== 'idle'}
                    onClick={() => runFakeInstallSimulation('update')}
                  >
                    {t('debug.fakeHomeUpdate')}
                  </button>
                  <button
                    type="button"
                    className="btn-muted home-debug-fake-install__btn portal-rift-hover"
                    disabled={phase !== 'idle' || launchPhase !== 'idle'}
                    onClick={() => runFakeInstallSimulation('download')}
                  >
                    {t('debug.fakeHomeDownload')}
                  </button>
                  <button
                    type="button"
                    className="btn-muted home-debug-fake-install__btn portal-rift-hover"
                    disabled={phase !== 'idle' || launchPhase !== 'idle'}
                    onClick={() => setFakeSetupOpen(true)}
                  >
                    {t('debug.fakeHomeSetupExe')}
                  </button>
                </div>
              ) : undefined
            }
            cta={
              <>
                {!modpackUi.loading && modpackUi.error ? (
                  <p className="home-modpack-err" role="alert">
                    {modpackUi.error}
                  </p>
                ) : null}
                <div className="home-action-deck-wrap">
                  <div className="home-action-deck home-action-deck--studio">
                    <div className={`play-row${packNeedsAction ? ' play-row--pack-cta' : ''}`}>
                      {homePackReadyA11y ? (
                        <span id="home-pack-ready-sr" className="sr-only">
                          {t('home.packReady')}
                        </span>
                      ) : null}
                      {packNeedsAction ? (
                        <div className="play-row-primary">
                          <p className="home-pack-action-title">
                            {modpackUi.needsInstall
                              ? t('home.ctaInstallTitle')
                              : modpackUi.needsVersionChange
                                ? t('home.ctaVersionTitle')
                                : t('home.ctaUpdateTitle')}
                          </p>
                          <span className="portal-cta-rim">
                            <button
                              type="button"
                              className={`btn-play btn-play--pack-action portal-rift-hover${reduceMotionEffective ? '' : ' btn-play--pulse-soft'} btn-play--muted${
                                primaryActionAck ? ' btn-play--action-ack' : ''
                              }`}
                              disabled={phase !== 'idle' || launchPhase !== 'idle'}
                              aria-describedby={homePackReadyA11y ? 'home-pack-ready-sr' : undefined}
                              onPointerDown={() => {
                                if (phase === 'idle' && launchPhase === 'idle') triggerPrimaryActionAck()
                              }}
                              onClick={() => void onInstall()}
                            >
                              <span className="btn-play-label btn-play-label--wrap">
                                {modpackUi.needsInstall
                                  ? t('home.ctaInstallAction')
                                  : modpackUi.needsVersionChange
                                    ? t('home.ctaVersionAction')
                                    : t('home.ctaUpdateAction')}
                              </span>
                            </button>
                          </span>
                        </div>
                      ) : (
                        <span className="portal-cta-rim">
                          <button
                            type="button"
                            className={`btn-play portal-rift-hover${launchPhase === 'running' ? ' btn-play-close' : ''}${
                              launchPhase === 'idle' && homePackReadyA11y && !reduceMotionEffective
                                ? ' btn-play--ready'
                                : ''
                            }${
                              launchPhase === 'idle' &&
                              !packNeedsAction &&
                              (modpackUi.loading || Boolean(modpackUi.error))
                                ? ' btn-play--muted'
                                : ''
                            }${launchPhase === 'launching' ? ' btn-play--launching' : ''}${
                              primaryActionAck ? ' btn-play--action-ack' : ''
                            }`}
                            disabled={
                              launchPhase === 'launching' ||
                              backgroundInstallOrUninstall ||
                              phase === 'busy' ||
                              modpackUi.loading ||
                              modpackUi.needsInstall ||
                              modpackUi.needsUpdate ||
                              modpackUi.needsVersionChange
                            }
                            aria-describedby={homePackReadyA11y ? 'home-pack-ready-sr' : undefined}
                            aria-label={
                              launchPhase === 'launching'
                                ? t('home.playLaunchingAria')
                                : launchPhase === 'running'
                                  ? t('home.playClose')
                                  : t('home.play')
                            }
                            onPointerDown={() => {
                              if (
                                launchPhase !== 'launching' &&
                                !backgroundInstallOrUninstall &&
                                phase !== 'busy' &&
                                !modpackUi.loading &&
                                !modpackUi.needsInstall &&
                                !modpackUi.needsUpdate &&
                                !modpackUi.needsVersionChange
                              ) {
                                triggerPrimaryActionAck()
                              }
                            }}
                            onClick={() => void onLaunchOrClose()}
                          >
                            {launchPhase === 'running' ? <IconStop /> : <IconPlay />}
                            <span
                              className={`btn-play-label${
                                launchPhase === 'launching'
                                  ? ' btn-play-label--ellipsis'
                                  : launchPhase === 'running'
                                    ? ' btn-play-label--close'
                                    : ''
                              }`}
                            >
                              {launchPhase === 'launching'
                                ? `${t('home.playLaunchingBase')}${settings.uiReduceMotion ? '…' : '.'.repeat(launchDots)}`
                                : launchPhase === 'running'
                                  ? t('home.playClose')
                                  : t('home.play')}
                            </span>
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </>
            }
          />
        )}

        {displayView === 'news' && (
          <PortalHub section={portalSection} onSectionChange={setPortalSection}>
            <PortalHome
              t={t}
              versionLabel={LAUNCHER_VERSION_DISPLAY}
              changelog={LAUNCHER_CHANGELOG}
              recentGames={portalRecentGames}
              suggestions={portalSuggestions}
              locale={locale}
              reduceMotion={reduceMotionEffective}
              onPlayRecent={onPlayRecent}
              onOpenSuggestion={(id) => {
                if (!isModpackId(id)) return
                void playUiSound('click', uiSoundPrefs)
                selectModpack(id)
              }}
              social={newsHubSocialRows().map((row) => ({
                id: row.id,
                url: row.url,
                label: t(newsHubSocialLabelKey(row.id)),
                icon: <NewsHubSocialIcon id={row.id} className="portal-links-ico" />
              }))}
              onOpenSocial={(url) => void window.solea.openExternalUrl(url)}
              onGoCarousel={() => {
                void playUiSound('click', uiSoundPrefs)
                setPortalSection('carousel')
              }}
              renderChangelogBold={formatChangelogLine}
              collabLinks={{
                soleaSiteUrl: 'https://soleapixel.com',
                soleaDiscordUrl: DISCORD_INVITE_URL,
                cobbleSiteUrl: COBBLESTUDIO_SITE_URL,
                cobbleDiscordUrl: COBBLESTUDIO_DISCORD_URL
              }}
            />
            <PortalCarousel
              t={t}
              packs={portalCarouselPacks.map((m) => ({
                id: m.id,
                displayName: m.displayName,
                description: t(MODPACK_HOME_LEAD_KEY[m.id as ModpackIdUi])
              }))}
              index={portalCarouselIndex}
              onIndexChange={setPortalCarouselIndex}
              onSelectPlay={(id) => {
                void playUiSound('click', uiSoundPrefs)
                void selectModpack(id)
              }}
              onGoHome={() => {
                void playUiSound('back', uiSoundPrefs)
                setPortalSection('home')
              }}
              reduceMotion={reduceMotionEffective}
            />
          </PortalHub>
        )}

        {displayView === 'screenshots' && (
          <>
            <Suspense
              fallback={
                <div className="screenshots-view screenshots-lazy-fallback">{t('screenshots.lazyLoading')}</div>
              }
            >
              <ScreenshotsViewLazy modpacksList={modpacksList} initialModpackId={activeModpackId} />
            </Suspense>
            <footer className="shell-footer shell-footer--bar">
              <span className="shell-footer__version">{LAUNCHER_VERSION_DISPLAY}</span>
              <span className="shell-footer__credits">
                {t('home.footer', { name: shellFooterLegalName })}
              </span>
              <span className="shell-footer__spacer" aria-hidden />
            </footer>
          </>
        )}

        {displayView === 'settings' && (
          <div className="portal-settings">
            <div className="portal-settings__scroll" tabIndex={0} role="region" aria-label={t('settings.title')}>
              <div className="portal-settings__content">
                <header className="portal-settings__header">
                  <button
                    type="button"
                    className="portal-settings__icon portal-rift-hover"
                    aria-label={t('settings.title')}
                    onClick={() => bumpSettingsDebugTap()}
                  >
                    <IconHome className="settings-header-ico-svg" aria-hidden />
                  </button>
                  <div className="portal-settings__header-text">
                    <p className="portal-settings__eyebrow">{t('portal.uiName')}</p>
                    <h2 className="portal-settings__title">{t('settings.headerLauncher')}</h2>
                    <p className="portal-settings__lead">{t('settings.title')}</p>
                  </div>
                </header>

                <>
                  <details className="set-card portal-settings__card" open>
                    <summary>
                      <div className="settings-summary-with-help">
                        <div>
                          {t('settings.afterLaunch')}
                          <div className="sub">{t('settings.afterLaunchSub')}</div>
                        </div>
                        <SettingsGlossaryTrigger
                          gkey="afterLaunch"
                          openKey={settingsGlossaryKey}
                          setOpenKey={setSettingsGlossaryKey}
                          t={t}
                          discordUrl={DISCORD_INVITE_URL}
                        />
                      </div>
                    </summary>
                    <div className="inner">
                      <LauncherSelect
                        value={settings.afterLaunch}
                        onChange={(v) =>
                          setSettings((s) => ({ ...s, afterLaunch: v as 'keep' | 'minimize' }))
                        }
                        options={[
                          { value: 'keep', label: t('settings.afterKeep') },
                          { value: 'minimize', label: t('settings.afterMinimize') }
                        ]}
                      />
                      <div className="settings-after-launch-extras">
                        <SettingsToggle
                          checked={settings.openGameLogOnInstanceLaunch}
                          onChange={(v) =>
                            setSettings((s) => ({ ...s, openGameLogOnInstanceLaunch: v }))
                          }
                          label={
                            <span className="settings-label-help-row">
                              {t('settings.openLogConsoleOnLaunch')}
                              <SettingsGlossaryTrigger
                                gkey="openLogConsole"
                                openKey={settingsGlossaryKey}
                                setOpenKey={setSettingsGlossaryKey}
                                t={t}
                                discordUrl={DISCORD_INVITE_URL}
                              />
                            </span>
                          }
                          description={t('settings.openLogConsoleOnLaunchSub')}
                        />
                      </div>
                    </div>
                  </details>

                  <details className="set-card portal-settings__card">
                    <summary>
                      <div className="settings-summary-with-help">
                        <div>
                          {t('settings.network')}
                          <div className="sub">{t('settings.networkSub')}</div>
                        </div>
                        <SettingsGlossaryTrigger
                          gkey="networkCard"
                          openKey={settingsGlossaryKey}
                          setOpenKey={setSettingsGlossaryKey}
                          t={t}
                          discordUrl={DISCORD_INVITE_URL}
                        />
                      </div>
                    </summary>
                    <div className="inner settings-network-panel">
                      <p className="settings-network-intro">{t('settings.networkIntro')}</p>
                      <p className="settings-network-section-title">{t('settings.networkDownloadsSection')}</p>
                      <div className="field-grid settings-network-grid">
                        <label>
                          <span className="settings-label-help-row">
                            {t('settings.downloadThreads')}
                            <SettingsGlossaryTrigger
                              gkey="downloadThreads"
                              openKey={settingsGlossaryKey}
                              setOpenKey={setSettingsGlossaryKey}
                              t={t}
                              discordUrl={DISCORD_INVITE_URL}
                            />
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={48}
                            value={settings.downloadThreads}
                            onChange={(e) => setNum('downloadThreads', e.target.value)}
                          />
                        </label>
                        <label>
                          <span className="settings-label-help-row">
                            {t('settings.timeout')}
                            <SettingsGlossaryTrigger
                              gkey="networkTimeout"
                              openKey={settingsGlossaryKey}
                              setOpenKey={setSettingsGlossaryKey}
                              t={t}
                              discordUrl={DISCORD_INVITE_URL}
                            />
                          </span>
                          <input
                            type="number"
                            min={5000}
                            max={120000}
                            step={1000}
                            value={settings.networkTimeoutMs}
                            onChange={(e) => setNum('networkTimeoutMs', e.target.value)}
                          />
                        </label>
                      </div>
                      <div className="settings-network-rule" role="presentation" />
                      <p className="settings-network-section-title">{t('settings.networkMicrosoftSection')}</p>
                      <p className="settings-network-hint">{t('settings.azureSectionHint')}</p>
                      <label className="full settings-network-azure-label">
                        <span className="settings-label-help-row">
                          {t('settings.azureId')}
                          <SettingsGlossaryTrigger
                            gkey="azureId"
                            openKey={settingsGlossaryKey}
                            setOpenKey={setSettingsGlossaryKey}
                            t={t}
                            discordUrl={DISCORD_INVITE_URL}
                          />
                        </span>
                        <input
                          type="text"
                          value={settings.azureClientId}
                          onChange={(e) => setSettings((s) => ({ ...s, azureClientId: e.target.value }))}
                          spellCheck={false}
                          placeholder={t('settings.azurePlaceholder')}
                        />
                      </label>
                    </div>
                    <div className="inner settings-net-extras">
                      <div className="settings-toggle-stack">
                        <div className="settings-toggle-with-help">
                          <SettingsToggle
                            checked={settings.networkSlowDownloads === true}
                            onChange={(next) => setSettings((s) => ({ ...s, networkSlowDownloads: next }))}
                            label={t('settings.networkSlowDownloads')}
                          />
                          <SettingsGlossaryTrigger
                            gkey="networkSlow"
                            openKey={settingsGlossaryKey}
                            setOpenKey={setSettingsGlossaryKey}
                            t={t}
                            discordUrl={DISCORD_INVITE_URL}
                          />
                        </div>
                      </div>
                      <p className="settings-roadmap-hint">{t('settings.networkRoadmapHint')}</p>
                    </div>
                  </details>

                  <details className="set-card portal-settings__card">
                    <summary>
                      <div>
                        {t('settings.cacheMaintenance')}
                        <div className="sub">{t('settings.cacheMaintenanceSub')}</div>
                      </div>
                    </summary>
                    <div className="inner cache-maintenance-panel">
                      {cacheStats ? (
                        <>
                          <p className="cache-line">
                            <strong>{t('settings.cacheLauncherDisk')}</strong>{' '}
                            {formatBytes(cacheStats.launcherCachesBytes)}
                          </p>
                          <p className="cache-line">
                            <strong>{t('settings.cacheLauncherLogs')}</strong>{' '}
                            {formatBytes(cacheStats.launcherLogsBytes)}
                          </p>
                          <p className="cache-line cache-line--sub">
                            <strong>{t('settings.clearMemoryData')}</strong>
                            <span className="cache-memory-hint"> {t('settings.clearMemoryDataSub')}</span>
                          </p>
                          <div className="cache-actions">
                            <button
                              type="button"
                              className="btn-danger-outline"
                              onClick={() => setCacheClearConfirm('launcher')}
                            >
                              {t('settings.cacheClearLauncher')}
                            </button>
                            <button
                              type="button"
                              className="btn-danger-outline"
                              onClick={() => setCacheClearConfirm('logs')}
                            >
                              {t('settings.cacheClearLogs')}
                            </button>
                            <button
                              type="button"
                              className="btn-danger-outline"
                              onClick={() => setMemoryClearOpen(true)}
                            >
                              {t('settings.clearMemoryData')}
                            </button>
                          </div>
                        </>
                      ) : (
                        <p className="cache-loading">{t('settings.cacheLoading')}</p>
                      )}
                    </div>
                  </details>

                  <details className="set-card portal-settings__card" open>
                    <summary>
                      <div>
                        {t('settings.appearance')}
                        <div className="sub">{t('settings.appearanceSub')}</div>
                      </div>
                    </summary>
                    <div className="inner field-grid">
                      <label className="full">
                        {t('settings.lang')}
                        <LauncherSelect
                          value={settings.uiLanguage}
                          onChange={(v) =>
                            setSettings((s) => ({ ...s, uiLanguage: v as 'en' | 'fr' }))
                          }
                          options={[
                            { value: 'en', label: t('settings.langEn') },
                            { value: 'fr', label: t('settings.langFr') }
                          ]}
                        />
                      </label>

                      <div className="full settings-appearance-section">
                        <p className="settings-appearance-eyebrow">{t('settings.appearanceBlockTheme')}</p>
                        <p className="settings-appearance-lead">{t('settings.appearanceBlockThemeDesc')}</p>
                        <label className="full">
                          {t('settings.theme')}
                          <div className="sub">{t('settings.themeSub')}</div>
                          <LauncherSelect
                            value={settings.uiTheme}
                            onChange={(v) => setSettings((s) => ({ ...s, uiTheme: v as UiTheme }))}
                            options={themeSelectEntries(t)}
                          />
                          <p className="settings-theme-detail">
                            {t(`settings.themeDetail.${settings.uiTheme}`)}
                          </p>
                        </label>
                        <div className="full settings-theme-glass-block">
                          <SettingsToggle
                            checked={settings.uiChromeGlass}
                            disabled={settings.uiLiquidGlass}
                            onChange={(next) =>
                              setSettings((s) =>
                                applyExclusiveGlassUi({
                                  ...s,
                                  uiChromeGlass: next,
                                  uiLiquidGlass: next ? false : s.uiLiquidGlass
                                })
                              )
                            }
                            label={t('settings.chromeGlass')}
                            description={
                              settings.uiLiquidGlass
                                ? t('settings.chromeGlassDisabledByLiquid')
                                : t('settings.chromeGlassSub')
                            }
                          />
                          <SettingsToggle
                            checked={settings.uiLiquidGlass}
                            onChange={(next) =>
                              setSettings((s) =>
                                applyExclusiveGlassUi({
                                  ...s,
                                  uiLiquidGlass: next,
                                  uiChromeGlass: next ? false : s.uiChromeGlass
                                })
                              )
                            }
                            label={t('settings.liquidGlass')}
                            description={t('settings.liquidGlassSub')}
                          />
                        </div>
                      </div>

                      <div className="full settings-appearance-section">
                        <p className="settings-appearance-eyebrow">{t('settings.appearanceBlockComfort')}</p>
                        <p className="settings-appearance-lead">{t('settings.appearanceBlockComfortDesc')}</p>
                        <label className="full">
                          {t('settings.fontScale')}
                          <LauncherSelect
                            value={settings.uiFontScale}
                            onChange={(v) =>
                              setSettings((s) => ({ ...s, uiFontScale: v as 's' | 'm' | 'l' }))
                            }
                            options={[
                              { value: 's', label: t('settings.fontS') },
                              { value: 'm', label: t('settings.fontM') },
                              { value: 'l', label: t('settings.fontL') }
                            ]}
                          />
                        </label>
                        <div className="full settings-toggle-stack">
                          <SettingsToggle
                            checked={settings.uiReduceMotion}
                            onChange={(next) => setSettings((s) => ({ ...s, uiReduceMotion: next }))}
                            label={t('settings.reduceMotion')}
                          />
                          <SettingsToggle
                            checked={settings.uiCompact}
                            onChange={(next) => setSettings((s) => ({ ...s, uiCompact: next }))}
                            label={t('settings.uiCompact')}
                          />
                        </div>
                      </div>

                      <div className="full settings-appearance-section">
                        <p className="settings-appearance-eyebrow">{t('settings.appearanceBlockNotify')}</p>
                        <p className="settings-appearance-lead">{t('settings.appearanceBlockNotifyDesc')}</p>
                        <div className="full settings-toggle-stack">
                          <SettingsToggle
                            checked={settings.nativeNotifications !== false}
                            onChange={(next) => setSettings((s) => ({ ...s, nativeNotifications: next }))}
                            label={t('settings.nativeNotifications')}
                          />
                          <SettingsToggle
                            checked={settings.discordRichPresence}
                            onChange={(next) => setSettings((s) => ({ ...s, discordRichPresence: next }))}
                            label={t('settings.discordRp')}
                          />
                        </div>
                      </div>

                      <div className="full settings-appearance-section">
                        <p className="settings-appearance-eyebrow">{t('settings.appearanceBlockUpdates')}</p>
                        <p className="settings-appearance-lead">{t('settings.appearanceBlockUpdatesDesc')}</p>
                        <label className="full">
                          {t('settings.updateChannel')}
                          <LauncherSelect
                            value={settings.updateChannel}
                            onChange={(v) =>
                              setSettings((s) => ({
                                ...s,
                                updateChannel: v as 'stable' | 'beta'
                              }))
                            }
                            options={[
                              { value: 'stable', label: t('settings.channelStable') },
                              { value: 'beta', label: t('settings.channelBeta') }
                            ]}
                          />
                        </label>
                        <div
                          className="full settings-updater-row"
                          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}
                        >
                          <button type="button" className="btn-muted" onClick={() => void onCheckUpdates()}>
                            {t('settings.checkUpdates')}
                          </button>
                          {updateDownloaded ? (
                            <button type="button" className="btn-save" onClick={() => void window.solea.quitAndInstall()}>
                              {t('updater.restartNow')}
                            </button>
                          ) : null}
                        </div>
                      </div>

                    </div>
                  </details>

                  <details className="set-card portal-settings__card" open>
                    <summary>
                      <div>
                        {t('settings.audio')}
                        <div className="sub">{t('settings.audioSub')}</div>
                      </div>
                    </summary>
                    <div className="inner field-grid">
                      <div className="full settings-toggle-stack">
                        <SettingsToggle
                          checked={settings.uiSounds}
                          onChange={(next) => setSettings((s) => ({ ...s, uiSounds: next }))}
                          label={t('settings.uiSounds')}
                        />
                        {settings.uiSounds ? (
                          <>
                            <div
                              className="full settings-volume-control"
                              style={
                                {
                                  ['--settings-vol-pct' as string]: `${Math.round((settings.uiSoundVolume ?? 1) * 100)}%`
                                } as CSSProperties
                              }
                            >
                              <div className="settings-volume-header">
                                <span className="settings-volume-title">{t('settings.uiSoundVolume')}</span>
                                <span className="settings-volume-pct" aria-live="polite">
                                  {Math.round((settings.uiSoundVolume ?? 1) * 100)}%
                                </span>
                              </div>
                              <div className="settings-volume-row">
                                <span className="settings-volume-cap">0</span>
                                <input
                                  type="range"
                                  className="settings-volume-range"
                                  min={0}
                                  max={100}
                                  value={Math.round((settings.uiSoundVolume ?? 1) * 100)}
                                  onChange={(e) =>
                                    setSettings((s) => ({
                                      ...s,
                                      uiSoundVolume: Number(e.target.value) / 100
                                    }))
                                  }
                                  aria-label={t('settings.uiSoundVolume')}
                                />
                                <span className="settings-volume-cap">100</span>
                              </div>
                            </div>
                            <SettingsToggle
                              checked={settings.uiSoundInstall !== false}
                              onChange={(next) => setSettings((s) => ({ ...s, uiSoundInstall: next }))}
                              label={t('settings.uiSoundInstall')}
                            />
                            <SettingsToggle
                              checked={settings.uiSoundLaunch !== false}
                              onChange={(next) => setSettings((s) => ({ ...s, uiSoundLaunch: next }))}
                              label={t('settings.uiSoundLaunch')}
                            />
                          </>
                        ) : null}
                      </div>
                    </div>
                  </details>

                  <details className="set-card portal-settings__card">
                    <summary>
                      <div>
                        {t('settings.shortcuts')}
                        <div className="sub">{t('settings.shortcutsSub')}</div>
                      </div>
                    </summary>
                    <div className="inner settings-shortcuts-panel">
                      <p className="settings-shortcut-hint">{t('settings.shortcutHint')}</p>
                      {shortcutCapture ? (
                        <p className="settings-shortcut-listening" role="status" aria-live="polite">
                          {t('settings.shortcutListening')}
                        </p>
                      ) : null}
                      <dl className="settings-shortcuts-dl">
                        <div
                          className={`settings-shortcut-row${
                            shortcutCapture === 'open' ? ' settings-shortcut-row--editing' : ''
                          }`}
                        >
                          <dt>{t('settings.shortcutOpenSettings')}</dt>
                          <dd>
                            <kbd className="settings-shortcut-kbd" title={settings.uiShortcutOpenSettings}>
                              {formatAcceleratorForDisplay(settings.uiShortcutOpenSettings)}
                            </kbd>
                            <button
                              type="button"
                              className="btn-muted settings-shortcut-change"
                              onClick={() => setShortcutCapture('open')}
                            >
                              {t('settings.shortcutChange')}
                            </button>
                          </dd>
                        </div>
                        <div
                          className={`settings-shortcut-row${
                            shortcutCapture === 'news' ? ' settings-shortcut-row--editing' : ''
                          }`}
                        >
                          <dt>{t('settings.shortcutGoNews')}</dt>
                          <dd>
                            <kbd className="settings-shortcut-kbd" title={settings.uiShortcutGoNews}>
                              {formatAcceleratorForDisplay(settings.uiShortcutGoNews)}
                            </kbd>
                            <button
                              type="button"
                              className="btn-muted settings-shortcut-change"
                              onClick={() => setShortcutCapture('news')}
                            >
                              {t('settings.shortcutChange')}
                            </button>
                          </dd>
                        </div>
                        <div
                          className={`settings-shortcut-row${
                            shortcutCapture === 'account' ? ' settings-shortcut-row--editing' : ''
                          }`}
                        >
                          <dt>{t('settings.shortcutGoAccount')}</dt>
                          <dd>
                            {activeAcc?.offline ? (
                              <p className="settings-shortcut-offline-hint">{t('settings.shortcutGoAccountOffline')}</p>
                            ) : (
                              <>
                                <kbd className="settings-shortcut-kbd" title={settings.uiShortcutGoAccount}>
                                  {formatAcceleratorForDisplay(settings.uiShortcutGoAccount)}
                                </kbd>
                                <button
                                  type="button"
                                  className="btn-muted settings-shortcut-change"
                                  onClick={() => setShortcutCapture('account')}
                                >
                                  {t('settings.shortcutChange')}
                                </button>
                              </>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </details>

                  <section className="portal-settings__plus" aria-label={t('settings.navSectionMore')}>
                    <p className="portal-settings__plus-eyebrow">{t('settings.navSectionMore')}</p>
                    <div className="portal-settings__plus-grid">
                      <button
                        type="button"
                        className="portal-settings__plus-btn portal-rift-hover"
                        onClick={() => setCreditsModalOpen(true)}
                      >
                        {t('settings.creditsNav')}
                      </button>
                      <button
                        type="button"
                        className="portal-settings__plus-btn portal-rift-hover"
                        onClick={() => void window.solea.openExternalUrl('https://soleapixel.com/license')}
                      >
                        {t('settings.licenseNav')}
                      </button>
                      <button
                        type="button"
                        className="portal-settings__plus-btn portal-rift-hover"
                        onClick={openReportOnDiscord}
                      >
                        {t('home.help.report')}
                      </button>
                      <button
                        type="button"
                        className="portal-settings__plus-btn portal-rift-hover"
                        onClick={() => void window.solea.openUserDataFolder()}
                      >
                        {t('settings.userData')}
                      </button>
                    </div>
                    <div className="portal-settings__danger-zone">
                      <p className="portal-settings__danger-hint">{t('settings.uninstallLauncherHint')}</p>
                      <button
                        type="button"
                        className="portal-settings__uninstall-btn portal-rift-hover"
                        onClick={() => {
                          void window.solea.openLauncherUninstaller({ fake: testMode || undefined })
                        }}
                      >
                        {t('settings.uninstallLauncher')}
                      </button>
                    </div>
                  </section>
                </>

                {settingsFb ? (
                  <div className={`settings-feedback feedback ${settingsFb.ok ? 'ok' : 'err'}`}>
                    {settingsFb.text}
                  </div>
                ) : null}
              </div>
            </div>

            <footer className="portal-settings__footer">
              <div className="portal-settings__footer-actions">
                <button
                  type="button"
                  className="btn-save portal-rift-hover"
                  onClick={() => void saveAllSettings()}
                >
                  {t('settings.save')}
                </button>
                <button
                  type="button"
                  className="btn-muted portal-rift-hover"
                  disabled={settingsResetTabDisabled}
                  title={settingsResetTabDisabled ? t('settings.resetTabDisabledHint') : undefined}
                  onClick={openSettingsResetTabConfirm}
                >
                  {t('settings.reset')}
                </button>
                <button
                  type="button"
                  className="btn-muted portal-rift-hover"
                  onClick={() => setSettingsResetConfirm('all')}
                >
                  {t('settings.resetAll')}
                </button>
                <button
                  type="button"
                  className="btn-muted portal-rift-hover"
                  onClick={() => tryLeaveSettings(() => setView('news'))}
                >
                  {t('settings.back')}
                </button>
              </div>
            </footer>
          </div>
        )}

        {displayView === 'account' && (
          <div className="account-layout">
            <div className="account-scroll">
              <div className="account-panel">
              <header className="account-header">
                <div className="account-header-icon-wrap" aria-hidden>
                  <IconUser />
                </div>
                <div className="account-header-text">
                  <p className="account-page-eyebrow">{t('account.pageEyebrow')}</p>
                  <h2 className="account-title">{t('account.title')}</h2>
                  <p className="account-lead">{t('account.lead')}</p>
                </div>
              </header>

              {activeAcc ? (
                <>
                  <SkinAccountPreview
                    uuid={activeAcc.uuid}
                    refreshKey={accountSkinKey}
                    playerName={activeAcc.name}
                    viewerBackground="#141416"
                    skinAnim={settings.skinViewerAnimation}
                    reduceMotion={reduceMotionEffective}
                    onRefresh={() => setAccountSkinKey((k) => k + 1)}
                    onSkinAnimationChange={(v) => void persistSkinViewerAnimation(v)}
                  />

                  {accounts.length > 1 ? (
                    <details className="set-card account-more">
                      <summary>
                        <div>
                          {t('account.otherAccounts')}
                          <div className="sub">{t('account.otherAccountsSub')}</div>
                        </div>
                      </summary>
                      <div className="inner account-account-list">
                        {accounts.map((a) => (
                          <div key={a.uuid} className="account-row">
                            <span className="account-row-name">{a.name}</span>
                            <button
                              type="button"
                              className="btn-muted account-activate-btn"
                              disabled={a.uuid === activeAcc.uuid}
                              onClick={() => void switchActiveAccount(a.uuid, { refreshSkinKey: true })}
                            >
                              {a.uuid === activeAcc.uuid ? t('account.active') : t('account.activate')}
                            </button>
                          </div>
                        ))}
                      </div>
                    </details>
                  ) : null}

                  {accountFb && <div className="account-feedback">{accountFb}</div>}
                </>
              ) : (
                <p className="account-empty">{t('account.empty')}</p>
              )}
              </div>
            </div>
          </div>
        )}
        </div>
        {reportModalOpen && typeof document !== 'undefined'
          ? createPortal(
          <div
            className="pack-confirm-backdrop"
            role="presentation"
            onClick={() => {
              setReportHelpOpen(false)
              setReportModalOpen(false)
            }}
          >
            <div
              ref={reportModalRef}
              className="pack-confirm-modal pack-confirm-modal--support home-report-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="home-report-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="home-report-heading">
                <div className="home-report-heading-main">
                  <p className="pack-confirm-eyebrow">{t('home.help.report')}</p>
                  <h2 id="home-report-title" className="pack-confirm-title home-report-title">
                    {t('home.report.title')}
                  </h2>
                </div>
                <div className="home-report-heading-actions">
                  <button
                    type="button"
                    className={`home-report-icon-btn${reportHelpOpen ? ' is-active' : ''}`}
                    aria-expanded={reportHelpOpen}
                    aria-controls="home-report-help"
                    title={t('home.report.helpAria')}
                    onClick={() => setReportHelpOpen((o) => !o)}
                  >
                    <svg className="home-report-icon-btn-svg" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                      <path
                        d="M9.5 9.5a2.5 2.5 0 015 0c0 2-2.5 1.5-2.5 4M12 17h.01"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="home-report-discord-btn"
                    onClick={() => void window.solea.openExternalUrl(DISCORD_INVITE_URL)}
                  >
                    <IconDiscord className="home-report-discord-ico" />
                    <span>{t('home.report.joinDiscord')}</span>
                  </button>
                </div>
              </div>
              {reportHelpOpen ? (
                <div
                  id="home-report-help"
                  className="home-report-help"
                  role="region"
                  aria-label={t('home.report.helpTitle')}
                >
                  <p className="home-report-help-title">{t('home.report.helpTitle')}</p>
                  <p className="home-report-help-body">{t('home.report.helpBody')}</p>
                </div>
              ) : null}
              <p className="pack-confirm-body home-report-lead">{t('home.report.lead')}</p>
              <div className="home-report-panel">
                <div className="home-report-section">
                  <span className="home-report-section-label">{t('home.report.scopeLabel')}</span>
                  <div
                    className="home-report-segment"
                    role="group"
                    aria-label={t('home.report.scopeLabel')}
                  >
                    <button
                      type="button"
                      className={reportScope === 'launcher' ? 'is-active' : ''}
                      onClick={() => {
                        setReportScope('launcher')
                        setReportCategory(REPORT_LAUNCHER_CATEGORIES[0])
                      }}
                    >
                      {t('home.report.scopeLauncher')}
                    </button>
                    <button
                      type="button"
                      className={reportScope === 'instance' ? 'is-active' : ''}
                      onClick={() => {
                        setReportScope('instance')
                        setReportCategory(REPORT_INSTANCE_CATEGORIES[0])
                      }}
                    >
                      {t('home.report.scopeInstance')}
                    </button>
                  </div>
                  <p className="home-report-section-hint">{t('home.report.scopeHint')}</p>
                </div>
                <div className="home-report-fields">
                  {reportScope === 'instance' ? (
                    <>
                      <span className="home-report-label">{t('home.report.instance')}</span>
                      <LauncherSelect
                        className="home-report-launcher-select"
                        aria-label={t('home.report.instance')}
                        value={reportModpackId}
                        onChange={setReportModpackId}
                        options={reportInstanceSelectOptions}
                        disabled={reportInstanceSelectOptions.length === 0}
                      />
                    </>
                  ) : null}
                  <span className="home-report-label">{t('home.report.category')}</span>
                  <LauncherSelect
                    key={reportScope}
                    className="home-report-launcher-select"
                    aria-label={t('home.report.category')}
                    value={reportCategory}
                    onChange={setReportCategory}
                    options={reportCategorySelectOptions}
                  />
                  <label className="home-report-label" htmlFor="home-report-details">
                    {t('home.report.details')}
                  </label>
                  <textarea
                    id="home-report-details"
                    className="home-report-textarea"
                    rows={5}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                  />
                  <label className="home-report-check home-report-check--themed">
                    <input
                      type="checkbox"
                      className="home-report-check-input"
                      checked={reportIncludeTech}
                      onChange={(e) => setReportIncludeTech(e.target.checked)}
                    />
                    <span className="home-report-check-box" aria-hidden />
                    <span className="home-report-check-text">
                      {t(
                        reportScope === 'launcher'
                          ? 'home.report.includeTechLauncher'
                          : 'home.report.includeTech'
                      )}
                    </span>
                  </label>
                </div>
              </div>
              <div className="pack-confirm-actions home-report-actions">
                <button
                  type="button"
                  className="btn-muted pack-confirm-btn-cancel"
                  onClick={() => setReportModalOpen(false)}
                >
                  {t('home.report.close')}
                </button>
                <button
                  type="button"
                  className="btn-muted"
                  onClick={() => void copyReportToClipboard()}
                >
                  {t('home.report.copy')}
                </button>
                <button
                  type="button"
                  className="btn-save pack-confirm-btn-primary"
                  disabled={reportSending}
                  onClick={() => void sendReportDiscord()}
                >
                  {t('home.report.send')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
          : null}
        <SettingsUnsavedModal
          open={settingsUnsavedOpen}
          sections={settingsUnsavedSections}
          busy={settingsUnsavedBusy}
          onSave={handleUnsavedSave}
          onDiscard={handleUnsavedDiscard}
        />
        
        <PortalDownloadsModal
          open={downloadsOpen}
          t={t}
          jobs={downloadJobs}
          recent={(() => {
            const clearedAt = downloadRecentClearedAt
            const fromJobs = downloadRecent.filter((r) => r.finishedAt > clearedAt)
            const fromActivity = Object.entries(modpackActivityById)
              .filter(([, a]) => Boolean(a.lastInstallAt))
              .map(([id, a]) => {
                const finishedAt = Date.parse(a.lastInstallAt!)
                return {
                  id: `act-${id}-${a.lastInstallAt}`,
                  packId: id,
                  packName: modpacksList.find((m) => m.id === id)?.displayName ?? id,
                  kind: 'install' as const,
                  finishedAt: Number.isFinite(finishedAt) ? finishedAt : 0,
                  ok: true
                }
              })
              .filter((r) => r.finishedAt > clearedAt)
              .sort((a, b) => b.finishedAt - a.finishedAt)
            const merged = [...fromJobs]
            for (const r of fromActivity) {
              if (
                fromJobs.some(
                  (j) => j.packId === r.packId && Math.abs(j.finishedAt - r.finishedAt) < 180_000
                )
              ) {
                continue
              }
              merged.push(r)
            }
            return merged.sort((a, b) => b.finishedAt - a.finishedAt).slice(0, 20)
          })()}
          formatPercent={formatPercent}
          onClose={() => setDownloadsOpen(false)}
          onPauseJob={(jobId) => void onPauseDownloadJob(jobId)}
          onResumeJob={(jobId) => void onResumeDownloadJob(jobId)}
          onRemoveQueued={onRemoveQueuedDownload}
          onClearRecent={() => {
            const now = Date.now()
            setDownloadRecentClearedAt(now)
            try {
              localStorage.setItem(DOWNLOAD_RECENT_CLEARED_KEY, String(now))
            } catch {
              /* ignore */
            }
            persistDownloadRecent([])
          }}
        />

        <PortalPackSettingsModal
          open={packSettingsPackId !== null}
          title={t('portal.packSettingsTitle')}
          packName={
            packSettingsPackId
              ? modpacksList.find((m) => m.id === packSettingsPackId)?.displayName ??
                (isModpackId(packSettingsPackId) ? modpackName : packSettingsPackId)
              : ''
          }
          packIcon={
            packSettingsPackId && isModpackId(packSettingsPackId)
              ? MODPACK_THEME[packSettingsPackId].sidebarIcon
              : LOGO
          }
          t={t}
          onClose={closePackSettingsModal}
          onSave={() => void saveAllSettings()}
          onReset={openSettingsResetTabConfirm}
          resetDisabled={settingsResetTabDisabled}
          resetDisabledHint={t('settings.resetTabDisabledHint')}
          footerExtra={
            settingsFb ? (
              <div className={`settings-feedback feedback ${settingsFb.ok ? 'ok' : 'err'}`}>
                {settingsFb.text}
              </div>
            ) : null
          }
        >
              {packSettingsPackId && modpackSettingsReadyId !== packSettingsPackId ? (
                <div
                  className="settings-modpack-deferred-skeleton"
                  role="status"
                  aria-busy="true"
                  aria-label={t('settings.modpackPanelLoading')}
                />
              ) : null}

              {modpackSettingsReadyId !== null &&
                packSettingsPackId !== null &&
                isModpackId(modpackSettingsReadyId) ? (
                <>
                  <details className="set-card" open title={t('settings.ramAllocTooltip')}>
                    <summary>
                      <div className="settings-summary-with-help">
                        <div>
                          {t('settings.ram')}
                          <div className="sub">{t('settings.ramSub')}</div>
                        </div>
                        <SettingsGlossaryTrigger
                          gkey="ram"
                          openKey={settingsGlossaryKey}
                          setOpenKey={setSettingsGlossaryKey}
                          t={t}
                          discordUrl={DISCORD_INVITE_URL}
                        />
                      </div>
                    </summary>
                    <div className="inner memory-ram-settings-inner" title={t('settings.ramAllocTooltip')}>
                      <MemoryRamSlider
                        allocGb={ramStringToGb(
                          settings.modpackProfiles[modpackSettingsReadyId]?.memoryMax ?? settings.memoryMax
                        )}
                        totalGiB={memoryStats?.totalGiB ?? 16}
                        onChangeAllocGb={(gb) => patchPackRamFromSliderGb(modpackSettingsReadyId, gb)}
                      />
                    </div>
                  </details>

                  <details className="set-card set-card--resolution" open>
                    <summary>
                      <div className="settings-summary-with-help">
                        <div>
                          {t('settings.resolution')}
                          <div className="sub">{t('settings.resolutionSub')}</div>
                        </div>
                        <SettingsGlossaryTrigger
                          gkey="resolution"
                          openKey={settingsGlossaryKey}
                          setOpenKey={setSettingsGlossaryKey}
                          t={t}
                          discordUrl={DISCORD_INVITE_URL}
                        />
                      </div>
                    </summary>
                    <div className="inner modpack-resolution-panel">
                      <p className="modpack-resolution-lead">{t('settings.resolutionGameLead')}</p>
                      <div className="resolution-preset-block">
                        <span className="resolution-preset-label">{t('settings.resolutionPresetsLabel')}</span>
                        <div className="resolution-preset-buttons">
                          <button
                            type="button"
                            className="btn-muted resolution-preset-btn"
                            onClick={() =>
                              patchPackProfile(modpackSettingsReadyId, {
                                screenWidth: 800,
                                screenHeight: 600
                              })
                            }
                          >
                            {t('settings.resolutionPreset800')}
                          </button>
                          <button
                            type="button"
                            className="btn-muted resolution-preset-btn"
                            onClick={() =>
                              patchPackProfile(modpackSettingsReadyId, {
                                screenWidth: 1280,
                                screenHeight: 720
                              })
                            }
                          >
                            {t('settings.resolutionPreset720')}
                          </button>
                          <button
                            type="button"
                            className="btn-muted resolution-preset-btn"
                            onClick={() =>
                              patchPackProfile(modpackSettingsReadyId, {
                                screenWidth: 1920,
                                screenHeight: 1080
                              })
                            }
                          >
                            {t('settings.resolutionPreset1080')}
                          </button>
                        </div>
                      </div>
                      <div className="field-grid modpack-resolution-inputs">
                        <label>
                          {t('settings.width')}
                          <input
                            type="number"
                            value={settings.modpackProfiles[modpackSettingsReadyId]?.screenWidth ?? ''}
                            onChange={(e) =>
                              setPackNum(modpackSettingsReadyId, 'screenWidth', e.target.value, true)
                            }
                            placeholder="800"
                            min={640}
                            max={7680}
                          />
                        </label>
                        <label>
                          {t('settings.height')}
                          <input
                            type="number"
                            value={settings.modpackProfiles[modpackSettingsReadyId]?.screenHeight ?? ''}
                            onChange={(e) =>
                              setPackNum(modpackSettingsReadyId, 'screenHeight', e.target.value, true)
                            }
                            placeholder="600"
                            min={480}
                            max={4320}
                          />
                        </label>
                        <div className="full settings-toggle-stack modpack-resolution-fullscreen">
                          <SettingsToggle
                            checked={settings.modpackProfiles[modpackSettingsReadyId]?.fullscreen ?? false}
                            onChange={(next) =>
                              patchPackProfile(modpackSettingsReadyId, { fullscreen: next })
                            }
                            label={t('settings.fullscreen')}
                          />
                        </div>
                      </div>
                    </div>
                  </details>

                  <details className="set-card">
                    <summary>
                      <div>
                        {t('settings.gameArgs')}
                        <div className="sub">{t('settings.gameArgsSub')}</div>
                      </div>
                    </summary>
                    <div className="inner">
                      <textarea
                        rows={3}
                        value={settings.modpackProfiles[modpackSettingsReadyId]?.gameArgs ?? ''}
                        onChange={(e) =>
                          patchPackProfile(modpackSettingsReadyId, { gameArgs: e.target.value })
                        }
                        spellCheck={false}
                      />
                    </div>
                  </details>

                  <details className="set-card set-card--modpack-install" open>
                    <summary>
                      <div>
                        {t('settings.install')}
                        <div className="sub">{t('settings.installSub')}</div>
                      </div>
                    </summary>
                    <div className="inner modpack-maint-panel modpack-install-section">
                      <div className="modpack-install-stat">
                        <span className="modpack-install-stat-label">{t('settings.packStorage')}</span>
                        <span className="modpack-install-stat-value">
                          {packInstanceDetails === null
                            ? t('settings.packStorageLoading')
                            : packInstanceDetails.installed && packInstanceDetails.sizeBytes != null
                              ? formatBytes(packInstanceDetails.sizeBytes)
                              : t('settings.packNotInstalled')}
                        </span>
                      </div>

                      <div className="modpack-install-location-card">
                        <div className="modpack-install-location-header">
                          <span className="modpack-install-location-title">{t('settings.instancePath')}</span>
                          <div className="modpack-install-location-badges">
                            {instancePathConfirm && installLocationUi.showPendingStrip ? (
                              <span className="modpack-install-location-badge modpack-install-location-badge--preview">
                                {t('settings.instancePathPreviewBadge')}
                              </span>
                            ) : null}
                            {instancePathBusy && instancePathUiPreview ? (
                              <span className="modpack-install-location-badge modpack-install-location-badge--preview">
                                {t('settings.instancePathApplying')}
                              </span>
                            ) : null}
                            {!(instancePathBusy && instancePathUiPreview) ? (
                              installLocationUi.showCustomBadge ? (
                                <span className="modpack-install-location-badge modpack-install-location-badge--custom">
                                  {t('settings.instancePathBadgeCustom')}
                                </span>
                              ) : (
                                <span className="modpack-install-location-badge modpack-install-location-badge--default">
                                  {t('settings.instancePathBadgeDefault')}
                                </span>
                              )
                            ) : null}
                          </div>
                        </div>
                        {installLocationUi.showPendingStrip && instancePathConfirm ? (
                          <p className="modpack-install-pending-hint" role="status">
                            {t('settings.instancePathPendingHint')}
                          </p>
                        ) : null}
                        <div className="modpack-install-location-path-wrap">
                          <div className="modpack-install-location-path-label">
                            {t('settings.instancePathFullResolved')}
                          </div>
                          <div
                            className="modpack-install-location-path-box"
                            title={installLocationUi.displayedRoot || undefined}
                          >
                            {installLocationUi.showLoadingPath ? (
                              <span className="modpack-install-location-loading">
                                {t('settings.packStorageLoading')}
                              </span>
                            ) : (
                              <code>{installLocationUi.displayedRoot}</code>
                            )}
                          </div>
                          {!installLocationUi.showLoadingPath && installLocationUi.displayedRoot ? (
                            <button
                              type="button"
                              className="btn-quiet modpack-install-path-copy"
                              onClick={() => {
                                const p = installLocationUi.displayedRoot
                                if (!navigator.clipboard?.writeText) {
                                  pushToast(t('settings.instancePathCopyFailed'), 'error')
                                  return
                                }
                                void navigator.clipboard.writeText(p).then(
                                  () => pushToast(t('settings.instancePathCopied'), 'success'),
                                  () => pushToast(t('settings.instancePathCopyFailed'), 'error')
                                )
                              }}
                            >
                              {t('settings.instancePathCopy')}
                            </button>
                          ) : null}
                        </div>
                        <p className="modpack-maint-hint modpack-install-location-hint">
                          {t('settings.instancePathHint')}
                        </p>
                        <div className="modpack-install-location-actions">
                          <button
                            type="button"
                            className="btn-muted"
                            disabled={
                              packMaintBusy ||
                              instancePathBusy ||
                              backgroundInstallOrUninstall ||
                              launchPhase !== 'idle'
                            }
                            onClick={() => void onPickInstanceInstallFolder()}
                          >
                            {t('settings.instancePathChooseFolder')}
                          </button>
                          <button
                            type="button"
                            className="btn-muted"
                            disabled={
                              packMaintBusy || instancePathBusy || installLocationUi.resetDisabled
                            }
                            onClick={() => void onResetInstanceInstallFolder()}
                          >
                            {t('settings.instancePathResetDefault')}
                          </button>
                        </div>
                      </div>

                      {packInstanceDetails && !packInstanceDetails.installed ? (
                        <p className="modpack-maint-hint modpack-install-secondary-lead">
                          {t('settings.packMaintDisabledHint')}
                        </p>
                      ) : null}

                      {packInstanceDetails?.installed ? (
                      <div
                        className={`modpack-version-policy ${MODPACK_THEME[modpackSettingsReadyId].themeClass}`}
                      >
                        <SettingsToggle
                          checked={settings.modpackFollowLatest?.[modpackSettingsReadyId] !== false}
                          disabled={phase !== 'idle' || launchPhase !== 'idle'}
                          label={t('settings.packFollowLatest')}
                          description={t('settings.packFollowLatestSub')}
                          onChange={(next) => void onTogglePackFollowLatest(modpackSettingsReadyId, next)}
                        />
                        {settings.modpackFollowLatest?.[modpackSettingsReadyId] === false ? (
                          <div className="modpack-version-policy__pick">
                            {allModpacksAction?.find((p) => p.id === modpackSettingsReadyId)
                              ?.installedVersionNumber ? (
                              <p className="modpack-maint-hint">
                                {t('settings.packVersionCurrent', {
                                  version:
                                    allModpacksAction.find((p) => p.id === modpackSettingsReadyId)
                                      ?.installedVersionNumber ?? ''
                                })}
                              </p>
                            ) : null}
                            <p className="modpack-version-policy__label" id="pack-version-pick-label">
                              {t('settings.packVersionPick')}
                            </p>
                            {packVersionsBusy ? (
                              <p className="modpack-maint-hint">{t('settings.packVersionLoading')}</p>
                            ) : packVersionError ? (
                              <p className="modpack-maint-hint" role="alert">
                                {packVersionError}
                              </p>
                            ) : packVersionChoices.length === 0 ? (
                              <p className="modpack-maint-hint">{t('settings.packVersionEmpty')}</p>
                            ) : (
                              <div
                                ref={packVersionListRef}
                                id="pack-version-pick"
                                className="modpack-version-policy__list"
                                role="listbox"
                                aria-labelledby="pack-version-pick-label"
                              >
                                {packVersionChoices.map((v, index) => {
                                  const installedId = allModpacksAction?.find(
                                    (p) => p.id === modpackSettingsReadyId
                                  )?.installedVersionId
                                  const selected = packVersionDraft === v.id
                                  return (
                                    <button
                                      key={v.id}
                                      type="button"
                                      role="option"
                                      aria-selected={selected}
                                      className={`modpack-version-policy__option${selected ? ' is-selected' : ''}`}
                                      disabled={phase !== 'idle' || launchPhase !== 'idle'}
                                      onClick={() => setPackVersionDraft(v.id)}
                                    >
                                      <span className="modpack-version-policy__meta">
                                        <span className="modpack-version-policy__ver">{v.versionNumber}</span>
                                        {v.datePublished ? (
                                          <span className="modpack-version-policy__date">
                                            {formatPackVersionDate(v.datePublished, settings.uiLanguage)}
                                          </span>
                                        ) : null}
                                      </span>
                                      <span className="modpack-version-policy__tags">
                                        {index === 0 ? (
                                          <span className="modpack-version-policy__tag">
                                            {t('settings.packVersionLatest')}
                                          </span>
                                        ) : null}
                                        {installedId === v.id ? (
                                          <span className="modpack-version-policy__tag modpack-version-policy__tag--installed">
                                            {t('settings.packVersionInstalled')}
                                          </span>
                                        ) : null}
                                      </span>
                                    </button>
                                  )
                                })}
                              </div>
                            )}
                            <button
                              type="button"
                              className="btn-muted"
                              disabled={
                                !packVersionDraft ||
                                packVersionsBusy ||
                                phase !== 'idle' ||
                                launchPhase !== 'idle' ||
                                backgroundInstallOrUninstall
                              }
                              onClick={() => void onInstallPinnedPackVersion(modpackSettingsReadyId)}
                            >
                              {t('settings.packVersionInstall')}
                            </button>
                          </div>
                        ) : null}
                      </div>
                      ) : null}

                      <div className="modpack-install-secondary">
                        <p className="modpack-install-secondary-title">{t('settings.installAfterTitle')}</p>
                        <div className="modpack-folder-help-row">
                          <button
                            type="button"
                            className="btn-muted modpack-open-folder-btn"
                            disabled={!packInstanceDetails?.installed || packMaintBusy}
                            title={
                              !packInstanceDetails?.installed ? t('settings.packFolderDisabledHint') : undefined
                            }
                            onClick={() =>
                              void window.solea.openModpackInstanceFolder(modpackSettingsReadyId).then((r) => {
                                if (!r.ok) pushToast(r.error, 'error')
                              })
                            }
                          >
                            {t('settings.packOpenFolder')}
                          </button>
                          <SettingsGlossaryTrigger
                            gkey="instanceFolder"
                            openKey={settingsGlossaryKey}
                            setOpenKey={setSettingsGlossaryKey}
                            t={t}
                            discordUrl={DISCORD_INVITE_URL}
                          />
                        </div>
                      <p className="settings-label-help-row modpack-verify-glossary">
                        {t('settings.verifyFilesGlossaryLabel')}
                        <SettingsGlossaryTrigger
                          gkey="verifyFiles"
                          openKey={settingsGlossaryKey}
                          setOpenKey={setSettingsGlossaryKey}
                          t={t}
                          discordUrl={DISCORD_INVITE_URL}
                        />
                      </p>
                      <div className="settings-verify-files-row">
                        <button
                          type="button"
                          className="btn-muted"
                          disabled={
                            !packInstanceDetails?.installed ||
                            packMaintBusy ||
                            backgroundInstallOrUninstall ||
                            launchPhase !== 'idle'
                          }
                          title={
                            !packInstanceDetails?.installed
                              ? t('settings.packMaintDisabledHintShort')
                              : t('settings.verifyFilesTooltip')
                          }
                          onClick={() => void onSettingsVerify()}
                        >
                          {t('settings.verifyFilesBtn')}
                        </button>
                      </div>
                      {settingsVerifyResult ? (
                        <div
                          className={`verify-banner settings-verify-banner ${
                            settingsVerifyResult.ok ? 'ok' : 'fail'
                          } verify-banner--with-actions`}
                          role="status"
                          aria-live="polite"
                        >
                          <div className="verify-banner-body">
                            {settingsVerifyResult.ok ? (
                              <>{t('home.verifyOk')}</>
                            ) : settingsVerifyResult.reason === 'extra_mod' ? (
                              <>
                                <strong>{t('home.verifyExtraTitle')}</strong> — {t('home.verifyExtraBody')}
                                <ul>
                                  {(settingsVerifyResult.paths ?? []).map((path) => (
                                    <li key={path}>{path}</li>
                                  ))}
                                </ul>
                              </>
                            ) : settingsVerifyResult.reason === 'hash_mismatch' ? (
                              <>
                                {t('home.verifyHash', { detail: settingsVerifyResult.detail ?? '—' })}
                              </>
                            ) : settingsVerifyResult.reason === 'missing_file' ? (
                              <>
                                {t('home.verifyMissing', { detail: settingsVerifyResult.detail ?? '' })}
                              </>
                            ) : settingsVerifyResult.reason === 'no_lock' ? (
                              <>{t('home.verifyNoLock')}</>
                            ) : settingsVerifyResult.reason === 'read_error' ? (
                              <>
                                {t('home.verifyRead', {
                                  detail: settingsVerifyResult.detail ?? settingsVerifyResult.reason
                                })}
                              </>
                            ) : (
                              <>{settingsVerifyResult.detail ?? settingsVerifyResult.reason}</>
                            )}
                          </div>
                          <div className="verify-banner-actions">
                            {!settingsVerifyResult.ok ? (
                              <>
                                <button
                                  type="button"
                                  className="btn-quiet verify-banner-btn"
                                  disabled={phase !== 'idle' || launchPhase !== 'idle'}
                                  onClick={() => void onSettingsVerify()}
                                >
                                  {t('home.verify.retry')}
                                </button>
                                <button
                                  type="button"
                                  className="btn-quiet verify-banner-btn"
                                  disabled={phase !== 'idle' || launchPhase !== 'idle' || packMaintBusy}
                                  onClick={onSettingsVerifyRepair}
                                >
                                  {t('home.verify.repair')}
                                </button>
                              </>
                            ) : null}
                            <button
                              type="button"
                              className="btn-quiet verify-banner-btn"
                              onClick={() => setSettingsVerifyResult(null)}
                            >
                              {t('home.verify.dismiss')}
                            </button>
                          </div>
                        </div>
                      ) : null}
                        <div className="modpack-maint-actions modpack-install-maint-actions">
                          <button
                            type="button"
                            className="btn-muted"
                            disabled={
                              !packInstanceDetails?.installed ||
                              packMaintBusy ||
                              backgroundInstallOrUninstall ||
                              launchPhase !== 'idle'
                            }
                            title={
                              !packInstanceDetails?.installed ? t('settings.packMaintDisabledHintShort') : undefined
                            }
                            onClick={() => void onReinstallModpack(modpackSettingsReadyId)}
                          >
                            {t('settings.reinstall')}
                          </button>
                          <button
                            type="button"
                            className="btn-danger-outline"
                            disabled={
                              !packInstanceDetails?.installed ||
                              packMaintBusy ||
                              backgroundInstallOrUninstall ||
                              launchPhase !== 'idle'
                            }
                            title={
                              !packInstanceDetails?.installed ? t('settings.packMaintDisabledHintShort') : undefined
                            }
                            onClick={() => void onUninstallModpack(modpackSettingsReadyId)}
                          >
                            {t('settings.uninstall')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </details>
                </>
              ) : null}

        </PortalPackSettingsModal>

        <CreditsModal open={creditsModalOpen} onClose={() => setCreditsModalOpen(false)} />
        {addAccountModalOpen && typeof document !== 'undefined'
          ? createPortal(
          <div
            className="pack-confirm-backdrop add-account-modal-backdrop"
            role="presentation"
            onClick={() => {
              if (!addAccountBusy) closeAddAccountModal()
            }}
          >
            <div
              ref={addAccountModalRef}
              className="add-account-portal-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-account-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="add-account-portal-dismiss"
                aria-label={t('account.addModalClose')}
                disabled={addAccountBusy}
                onClick={() => closeAddAccountModal()}
              >
                ×
              </button>
              <p className="add-account-portal-eyebrow">{t('account.addModalEyebrow')}</p>
              <h2 id="add-account-modal-title" className="add-account-portal-title">
                {t('account.addModalTitle')}
              </h2>
              <p className="add-account-portal-lead">{t('account.addModalLead')}</p>

              {addAccountStep === 'pick' ? (
                <div className="add-account-portal-pick">
                  <div className="add-account-portal-choice">
                    <button
                      type="button"
                      className="add-account-portal-btn-ms"
                      disabled={addAccountBusy}
                      onClick={() => void handleAddAccountMicrosoft()}
                    >
                      <span className="add-account-portal-btn-label">
                        {addAccountBusy ? t('login.connectBusy') : t('login.connect')}
                      </span>
                      {!addAccountBusy ? (
                        <span className="add-account-portal-btn-sub">{t('account.addModalMicrosoftHint')}</span>
                      ) : null}
                    </button>
                  </div>
                  <div className="add-account-portal-or" aria-hidden>
                    <span className="add-account-portal-or-line" />
                    <span className="add-account-portal-or-text">{t('account.addModalOr')}</span>
                    <span className="add-account-portal-or-line" />
                  </div>
                  <div className="add-account-portal-choice">
                    <button
                      type="button"
                      className="add-account-portal-btn-offline"
                      disabled={addAccountBusy}
                      onClick={() => {
                        setAddAccountStep('offline')
                        setAddAccountErr(null)
                      }}
                    >
                      <span className="add-account-portal-btn-label">{t('login.playOffline')}</span>
                      <span className="add-account-portal-btn-sub">{t('account.addModalOfflineHint')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="add-account-portal-offline">
                  <button
                    type="button"
                    className="add-account-portal-back"
                    disabled={addAccountBusy}
                    onClick={() => {
                      setAddAccountStep('pick')
                      setAddAccountErr(null)
                    }}
                  >
                    {t('account.addModalBack')}
                  </button>
                  <p className="add-account-portal-offline-hint">{t('login.offlineModalLead')}</p>
                  <label className="add-account-portal-field" htmlFor="add-account-offline-input">
                    <span className="add-account-portal-field-label">{t('login.offlinePlaceholder')}</span>
                    <input
                      id="add-account-offline-input"
                      type="text"
                      className="add-account-portal-input"
                      value={addAccountOfflineName}
                      onChange={(e) => setAddAccountOfflineName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleAddAccountOfflineSubmit()
                      }}
                      placeholder={t('login.offlinePlaceholder')}
                      maxLength={16}
                      autoComplete="username"
                      autoFocus
                    />
                  </label>
                  {addAccountErr ? <p className="login-error add-account-portal-err">{addAccountErr}</p> : null}
                  <div className="add-account-portal-actions">
                    <button
                      type="button"
                      className="btn-muted add-account-portal-sec"
                      disabled={addAccountBusy}
                      onClick={() => {
                        setAddAccountStep('pick')
                        setAddAccountErr(null)
                      }}
                    >
                      {t('login.offlineCancel')}
                    </button>
                    <button
                      type="button"
                      className="add-account-portal-btn-ms add-account-portal-btn-ms--compact"
                      disabled={addAccountBusy}
                      onClick={() => void handleAddAccountOfflineSubmit()}
                    >
                      {addAccountBusy ? t('login.offlineBusy') : t('login.offlineValidate')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )
          : null}
        <ModpackUpdatesModal
          open={showModpackUpdatesModal}
          packs={allModpacksAction ?? []}
          onClose={() => setShowModpackUpdatesModal(false)}
        />
        {instancePathConfirm ? (
          <InstancePathChangeModal
            open
            busy={instancePathBusy}
            newRootPreview={instancePathConfirm.newRootPreview}
            onCancel={() => {
              if (!instancePathBusy) {
                setInstancePathConfirm(null)
                setInstancePathUiPreview(null)
              }
            }}
            onMove={() => void runInstancePathApply('move')}
            onReinstall={() => void runInstancePathApply('reinstall')}
          />
        ) : null}
        {packMaintConfirm?.kind === 'reinstall' ? (
          <PackMaintConfirmModal
            open
            variant="reinstall"
            onCancel={() => setPackMaintConfirm(null)}
            onConfirm={(preserve) => {
              const id = packMaintConfirm.packId
              setPackMaintConfirm(null)
              void executeReinstallModpack(id, preserve)
            }}
          />
        ) : null}
        {packMaintConfirm?.kind === 'uninstall' ? (
          <PackMaintConfirmModal
            open
            variant="uninstall"
            onCancel={() => setPackMaintConfirm(null)}
            onConfirm={() => {
              const id = packMaintConfirm.packId
              setPackMaintConfirm(null)
              void executeUninstallModpack(id)
            }}
          />
        ) : null}
        {cacheClearConfirm ? (
          <CacheClearConfirmModal
            open
            kind={cacheClearConfirm}
            onConfirm={onCacheClearConfirmResolved}
            onCancel={() => setCacheClearConfirm(null)}
          />
        ) : null}
        {memoryClearOpen ? (
          <MemoryClearConfirmModal
            open
            onConfirm={onMemoryClearConfirmResolved}
            onCancel={() => setMemoryClearOpen(false)}
          />
        ) : null}
        {settingsResetConfirm && typeof document !== 'undefined'
          ? createPortal(
          <div
            className="pack-confirm-backdrop pack-confirm-backdrop--front"
            role="presentation"
            onClick={() => setSettingsResetConfirm(null)}
          >
            <div
              ref={settingsResetModalRef}
              className="pack-confirm-modal pack-confirm-modal--cache solea-modal-surface"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="settings-reset-confirm-title"
              aria-describedby="settings-reset-confirm-desc"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="pack-confirm-eyebrow">{t('settings.resetConfirmEyebrow')}</p>
              <h2 id="settings-reset-confirm-title" className="pack-confirm-title">
                {t('confirm.packSureQuestion')}
              </h2>
              <p id="settings-reset-confirm-desc" className="pack-confirm-body">
                {settingsResetConfirm === 'all'
                  ? t('settings.resetAllBody')
                  : settingsResetConfirm === 'launcher-tab'
                    ? t('settings.resetTabBodyLauncher')
                    : t('settings.resetTabBodyModpack', {
                        name:
                          modpacksList.find((x) => x.id === settingsResetConfirm)?.displayName ??
                          settingsResetConfirm
                      })}
              </p>
              <div className="pack-confirm-actions">
                <button
                  type="button"
                  className="btn-muted pack-confirm-btn-cancel"
                  onClick={() => setSettingsResetConfirm(null)}
                >
                  {t('confirm.packCancel')}
                </button>
                <button
                  type="button"
                  className="btn-save pack-confirm-btn-primary"
                  onClick={() => void handleConfirmSettingsReset()}
                >
                  {settingsResetConfirm === 'all'
                    ? t('settings.resetAllConfirm')
                    : t('settings.resetTabConfirm')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
          : null}
        {backgroundInstallOrUninstall ? (
          <PortalInstallOverlay
            t={t}
            mode={phase === 'uninstalling' ? 'uninstall' : installUiMode}
            title={
              phase === 'uninstalling'
                ? t('globalProgress.uninstalling')
                : installUiMode === 'download'
                  ? t('portal.install.downloadEyebrow')
                  : t('globalProgress.installing')
            }
            line={installLine}
            percent={installPct}
            indeterminate={installIndeterminate}
            formatPercent={formatPercent}
            paused={downloadJobs.some((j) => j.status === 'paused')}
            onPause={
              phase === 'installing'
                ? () => {
                    const job = downloadJobsRef.current.find((j) => j.status === 'running')
                    if (job) void onPauseDownloadJob(job.jobId)
                    else void window.solea.setModpackInstallPaused(true)
                  }
                : undefined
            }
            onResume={
              phase === 'installing'
                ? () => {
                    const job = downloadJobsRef.current.find((j) => j.status === 'paused')
                    if (job) void onResumeDownloadJob(job.jobId)
                    else void window.solea.setModpackInstallPaused(false)
                  }
                : undefined
            }
            onOpenDownloads={phase === 'installing' ? () => setDownloadsOpen(true) : undefined}
          />
        ) : null}
        <PortalFakeSetupWizard
          open={fakeSetupOpen}
          t={t}
          onClose={() => setFakeSetupOpen(false)}
        />
        <div className="launcher-version-badge" role="status">
          {LAUNCHER_VERSION_DISPLAY}
        </div>
      </div>
    </div>
      </div>
    </div>
    </div>
  )
}
