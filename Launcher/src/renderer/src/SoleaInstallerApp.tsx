/** Custom Solea Pixel setup.exe UI — fake install / update only (no disk I/O). */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useI18n } from './i18n/I18nContext'
import logoUrl from './assets/branding/solea-installer-logo.png?url'
import './soleaInstaller.css'

type Flow = 'install' | 'update'
type Step = 'welcome' | 'options' | 'progress' | 'done'

const INSTALL_STEPS: Step[] = ['welcome', 'options', 'progress', 'done']
const UPDATE_STEPS: Step[] = ['welcome', 'progress', 'done']

const FAKE_FILES = [
  'Solea Pixel.exe',
  'resources/app.asar',
  'resources/elevate.exe',
  'locales/fr.pak',
  'locales/en-US.pak',
  'resources/app-icon.ico',
  'Uninstall Solea Pixel.exe',
  'LICENSE.txt'
]

const FAKE_UPDATE_FILES = [
  'resources/app.asar',
  'resources/app.asar.unpacked/…',
  'locales/fr.pak',
  'locales/en-US.pak',
  'Solea Pixel.exe',
  'resources/app-update.yml',
  'LICENSE.txt'
]

function readFlow(): Flow {
  const q = new URLSearchParams(window.location.search)
  return q.get('flow') === 'update' ? 'update' : 'install'
}

export function SoleaInstallerApp() {
  const { t, setLocale } = useI18n()
  const flow = useMemo(() => readFlow(), [])
  const real = useMemo(() => new URLSearchParams(window.location.search).get('real') === '1', [])
  const steps = flow === 'update' ? UPDATE_STEPS : INSTALL_STEPS
  const k = (key: string) => (flow === 'update' ? `installer.update.${key}` : `installer.${key}`)

  const [step, setStep] = useState<Step>('welcome')
  const [pct, setPct] = useState(0)
  const [line, setLine] = useState('')
  const [desktop, setDesktop] = useState(true)
  const [startMenu, setStartMenu] = useState(true)
  const [version, setVersion] = useState('')
  const [previousVersion, setPreviousVersion] = useState('')
  const [requiredLabel, setRequiredLabel] = useState('')
  const [error, setError] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stepIndex = Math.max(0, steps.indexOf(step))

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    document.title = t(k('windowTitle'))
    document.documentElement.setAttribute('data-solea-installer', '1')
    document.documentElement.setAttribute('data-installer-flow', flow)
    void window.solea
      .getSettings()
      .then((s) => setLocale(s.uiLanguage))
      .catch(() => {})
    void window.solea.installerState().then((state) => {
        setVersion(state.version)
        if (!real) return
        setPreviousVersion(state.previousVersion)
        setRequiredLabel(state.requiredLabel)
        setDesktop(state.desktop)
        setStartMenu(state.startMenu)
        if (state.resume) void startRealInstall(state.desktop, state.startMenu)
      }).catch(() => {})
    return () => {
      document.documentElement.removeAttribute('data-solea-installer')
      document.documentElement.removeAttribute('data-installer-flow')
      clearTimer()
    }
  }, [t, setLocale, flow])

  const orbs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        id: i,
        x: 12 + ((i * 17) % 76),
        y: 10 + ((i * 23) % 70),
        s: 0.55 + (i % 3) * 0.28,
        d: 4 + (i % 4) * 1.4
      })),
    []
  )

  const startRealInstall = async (desk = desktop, menu = startMenu) => {
    setError('')
    setStep('progress')
    setPct(0)
    setLine('')
    const off = window.solea.onInstallerProgress((p) => {
      setPct(p.pct)
      setLine(p.detail)
    })
    try {
      const result = await window.solea.installerStart({ desktop: desk, startMenu: menu })
      if (!result.ok) {
        if (!result.elevating) setError(result.error)
        return
      }
      setPct(100)
      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      off()
    }
  }

  const startFakeInstall = () => {
    if (real) {
      void startRealInstall()
      return
    }
    const files = flow === 'update' ? FAKE_UPDATE_FILES : FAKE_FILES
    setStep('progress')
    setPct(0)
    setLine(files[0]!)
    clearTimer()
    let n = 0
    const max = flow === 'update' ? 48 : 58
    timerRef.current = setInterval(() => {
      n += 1
      const next = Math.min(100, Math.round((n / max) * 100))
      setPct(next)
      const idx = Math.min(files.length - 1, Math.floor((n / max) * files.length))
      setLine(files[idx]!)
      if (next >= 100) {
        clearTimer()
        setStep('done')
      }
    }, 68)
  }

  const close = () => void window.solea.windowClose()

  return (
    <div className="sp-setup" data-step={step} data-flow={flow}>
      <div className="sp-setup__grain" aria-hidden />

      <header className="sp-setup__titlebar">
        <div className="sp-setup__drag" role="presentation">
          <img className="sp-setup__tb-ico" src={logoUrl} alt="" draggable={false} />
          <span className="sp-setup__tb-title">{t(k('windowTitle'))}</span>
          {real ? null : <span className="sp-setup__tb-badge">{t('installer.fakeBadge')}</span>}
          {flow === 'update' ? (
            <span className="sp-setup__tb-badge sp-setup__tb-badge--update">
              {t('installer.update.flowBadge')}
            </span>
          ) : null}
        </div>
        <div className="sp-setup__win">
          <button
            type="button"
            className="sp-setup__win-btn"
            aria-label={t('titlebar.minimize')}
            onClick={() => void window.solea.windowMinimize()}
          >
            <svg viewBox="0 0 12 12" aria-hidden>
              <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className="sp-setup__win-btn sp-setup__win-btn--close"
            aria-label={t('titlebar.close')}
            disabled={step === 'progress'}
            onClick={close}
          >
            <svg viewBox="0 0 12 12" aria-hidden>
              <path
                d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <div className="sp-setup__shell">
        <aside className="sp-setup__brand" aria-hidden>
          <div className="sp-setup__brand-wash" />
          <div className="sp-setup__brand-mesh" />
          {orbs.map((o) => (
            <span
              key={o.id}
              className="sp-setup__orb"
              style={
                {
                  left: `${o.x}%`,
                  top: `${o.y}%`,
                  '--sp-orb-s': o.s,
                  '--sp-orb-d': `${o.d}s`
                } as CSSProperties
              }
            />
          ))}
          <div className="sp-setup__brand-core">
            <div className="sp-setup__logo-ring">
              <img className="sp-setup__brand-logo" src={logoUrl} alt="" draggable={false} />
            </div>
            <p className="sp-setup__brand-name">SOLEA PIXEL</p>
            <p className="sp-setup__brand-sub">{t(k('brandSub'))}</p>
            {flow === 'update' ? (
              <div className="sp-setup__ver-chip">
                <span>{previousVersion || '—'}</span>
                <span className="sp-setup__ver-arrow" aria-hidden>
                  →
                </span>
                <span className="sp-setup__ver-new">{version}</span>
              </div>
            ) : null}
          </div>

          <ol className="sp-setup__steps">
            {steps.map((id, i) => (
              <li
                key={id}
                className={`sp-setup__step${
                  step === id ? ' is-active' : ''
                }${stepIndex > i ? ' is-done' : ''}`}
              >
                <span className="sp-setup__step-rail" aria-hidden>
                  <span className="sp-setup__step-dot" />
                  {i < steps.length - 1 ? <span className="sp-setup__step-line" /> : null}
                </span>
                <span className="sp-setup__step-label">{t(k(`step.${id}`))}</span>
              </li>
            ))}
          </ol>
        </aside>

        <main className="sp-setup__main">
          <div className="sp-setup__progress-top" aria-hidden>
            <div
              className="sp-setup__progress-top-fill"
              style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
            />
          </div>

          <div className="sp-setup__content" key={`${flow}-${step}`}>
            {step === 'welcome' ? (
              <>
                <p className="sp-setup__eyebrow">{t(k('welcomeEyebrow'))}</p>
                <h1 className="sp-setup__h1">{t(k('welcomeTitle'))}</h1>
                <p className="sp-setup__lead">{t(k('welcomeLead'))}</p>
                <ul className="sp-setup__bullets">
                  <li>
                    <span className="sp-setup__bullet-ico" aria-hidden>
                      01
                    </span>
                    <span>{t(k('bullet1'))}</span>
                  </li>
                  <li>
                    <span className="sp-setup__bullet-ico" aria-hidden>
                      02
                    </span>
                    <span>{t(k('bullet2'))}</span>
                  </li>
                  <li>
                    <span className="sp-setup__bullet-ico" aria-hidden>
                      03
                    </span>
                    <span>{t(k('bullet3'))}</span>
                  </li>
                </ul>
                {real ? null : <p className="sp-setup__hint">{t('installer.fakeHint')}</p>}
              </>
            ) : null}

            {step === 'options' && flow === 'install' ? (
              <>
                <p className="sp-setup__eyebrow">{t('installer.optionsEyebrow')}</p>
                <h1 className="sp-setup__h1">{t('installer.optionsTitle')}</h1>
                <p className="sp-setup__lead">{real ? t('installer.optionsLeadReal') : t('installer.optionsLead')}</p>
                <div className="sp-setup__path">
                  <span className="sp-setup__path-label">{t('installer.pathLabel')}</span>
                  <span className="sp-setup__path-value">{t('installer.pathValue')}</span>
                  <span className="sp-setup__path-folder" aria-hidden>
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="M3 7.5A2.5 2.5 0 015.5 5H9l2 2h7.5A2.5 2.5 0 0121 9.5v7A2.5 2.5 0 0118.5 19h-13A2.5 2.5 0 013 16.5v-9z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </div>
                <div className="sp-setup__checks">
                  <label className={`sp-setup__check${desktop ? ' is-on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={desktop}
                      onChange={(e) => setDesktop(e.target.checked)}
                    />
                    <span className="sp-setup__check-box" aria-hidden />
                    <span>{t('installer.optDesktop')}</span>
                  </label>
                  <label className={`sp-setup__check${startMenu ? ' is-on' : ''}`}>
                    <input
                      type="checkbox"
                      checked={startMenu}
                      onChange={(e) => setStartMenu(e.target.checked)}
                    />
                    <span className="sp-setup__check-box" aria-hidden />
                    <span>{t('installer.optStartMenu')}</span>
                  </label>
                </div>
                <div className="sp-setup__space">
                  <span>{real && requiredLabel ? t('installer.spaceRequiredReal', { size: requiredLabel }) : t('installer.spaceRequired')}</span>
                  <span className="sp-setup__space-sep" aria-hidden />
                  <span>{t('installer.spaceFree')}</span>
                </div>
              </>
            ) : null}

            {step === 'progress' ? (
              <>
                <p className="sp-setup__eyebrow">{t(k('progressEyebrow'))}</p>
                <h1 className="sp-setup__h1">{t(k('progressTitle'))}</h1>
                <p className="sp-setup__lead">{real ? t(flow === 'update' ? 'installer.update.progressLeadReal' : 'installer.progressLeadReal') : t(k('progressLead'))}</p>
                {error ? <p className="sp-setup__hint">{error}</p> : null}
                <div className="sp-setup__ring-wrap">
                  <svg className="sp-setup__ring" viewBox="0 0 120 120" aria-hidden>
                    <circle className="sp-setup__ring-bg" cx="60" cy="60" r="52" />
                    <circle
                      className="sp-setup__ring-fg"
                      cx="60"
                      cy="60"
                      r="52"
                      style={{
                        strokeDasharray: `${2 * Math.PI * 52}`,
                        strokeDashoffset: `${2 * Math.PI * 52 * (1 - pct / 100)}`
                      }}
                    />
                  </svg>
                  <div className="sp-setup__ring-label">
                    <strong>{pct}%</strong>
                  </div>
                </div>
                <div
                  className="sp-setup__track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <div className="sp-setup__fill" style={{ width: `${pct}%` }} />
                  <div className="sp-setup__fill-shine" style={{ left: `${Math.max(0, pct - 18)}%` }} />
                </div>
                <div className="sp-setup__prog-meta">
                  <span className="sp-setup__file" title={line}>
                    {line}
                  </span>
                </div>
              </>
            ) : null}

            {step === 'done' ? (
              <div className="sp-setup__done">
                <div className="sp-setup__done-mark" aria-hidden>
                  <svg viewBox="0 0 48 48" fill="none">
                    <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2.2" />
                    <path
                      d="M14 24.5l6.2 6.2L34 16.5"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p className="sp-setup__eyebrow">{t(k('doneEyebrow'))}</p>
                <h1 className="sp-setup__h1">{t(k('doneTitle'))}</h1>
                <p className="sp-setup__lead">
                  {real
                    ? t(flow === 'update' ? 'installer.update.doneLeadReal' : 'installer.doneLeadReal', { version })
                    : t(k('doneLead'))}
                </p>
                {real ? null : <p className="sp-setup__hint">{t('installer.fakeHint')}</p>}
              </div>
            ) : null}
          </div>

          <footer className="sp-setup__foot">
            <span className="sp-setup__ver">
              {flow === 'update' ? `${previousVersion || '—'} → ${version}` : `Solea Pixel ${version}`}
            </span>
            <div className="sp-setup__actions">
              {step === 'welcome' ? (
                <>
                  <button type="button" className="sp-setup__btn sp-setup__btn--ghost" onClick={close}>
                    {t('installer.cancel')}
                  </button>
                  <button
                    type="button"
                    className="sp-setup__btn sp-setup__btn--primary"
                    onClick={() => {
                      if (flow === 'update') startFakeInstall()
                      else setStep('options')
                    }}
                  >
                    {flow === 'update' ? t('installer.update.start') : t('installer.next')}
                  </button>
                </>
              ) : null}
              {step === 'options' ? (
                <>
                  <button
                    type="button"
                    className="sp-setup__btn sp-setup__btn--ghost"
                    onClick={() => setStep('welcome')}
                  >
                    {t('installer.back')}
                  </button>
                  <button
                    type="button"
                    className="sp-setup__btn sp-setup__btn--primary"
                    onClick={startFakeInstall}
                  >
                    {t('installer.install')}
                  </button>
                </>
              ) : null}
              {step === 'done' ? (
                <button
                  type="button"
                  className="sp-setup__btn sp-setup__btn--primary"
                  onClick={() => {
                    if (real) void window.solea.installerLaunch().finally(() => close())
                    else close()
                  }}
                >
                  {real ? t('installer.update.finish') : flow === 'update' ? t('installer.update.finish') : t('installer.finish')}
                </button>
              ) : null}
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
