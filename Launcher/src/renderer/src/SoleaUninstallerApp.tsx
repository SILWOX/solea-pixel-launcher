/** Custom Solea Pixel uninstaller — fake when opened from test mode (no disk I/O). */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useI18n } from './i18n/I18nContext'
import logoUrl from './assets/branding/solea-installer-logo.png?url'
import './soleaUninstaller.css'

type Step = 'welcome' | 'options' | 'progress' | 'done'

const STEPS: Step[] = ['welcome', 'options', 'progress', 'done']

const FAKE_REMOVE = [
  'Solea Pixel.exe',
  'resources/app.asar',
  'resources/elevate.exe',
  'locales/fr.pak',
  'locales/en-US.pak',
  'Uninstall Solea Pixel.exe',
  'Start Menu shortcuts',
  'Desktop shortcut'
]

export function SoleaUninstallerApp() {
  const { t, setLocale } = useI18n()
  const fake = useMemo(() => {
    const q = new URLSearchParams(window.location.search)
    return q.get('fake') !== '0'
  }, [])

  const [step, setStep] = useState<Step>('welcome')
  const [pct, setPct] = useState(0)
  const [line, setLine] = useState('')
  const [keepData, setKeepData] = useState(true)
  const [version, setVersion] = useState('')
  const [error, setError] = useState('')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stepIndex = STEPS.indexOf(step)

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    document.title = t('uninstaller.windowTitle')
    document.documentElement.setAttribute('data-solea-uninstaller', '1')
    void window.solea
      .getSettings()
      .then((s) => setLocale(s.uiLanguage))
      .catch(() => {})
    void window.solea.uninstallerState().then((state) => {
      setVersion(state.version)
      if (!fake) {
        setKeepData(state.keepData)
        if (state.resume) void startRealUninstall(state.keepData)
      }
    }).catch(() => {})
    return () => {
      document.documentElement.removeAttribute('data-solea-uninstaller')
      clearTimer()
    }
  }, [t, setLocale])

  const orbs = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        id: i,
        x: 14 + ((i * 19) % 72),
        y: 12 + ((i * 21) % 68),
        s: 0.5 + (i % 3) * 0.3,
        d: 4.2 + (i % 3) * 1.5
      })),
    []
  )

  const startRealUninstall = async (keep = keepData) => {
    setError('')
    setStep('progress')
    setPct(0)
    setLine('')
    const off = window.solea.onInstallerProgress((p) => {
      setPct(p.pct)
      setLine(p.detail)
    })
    try {
      const result = await window.solea.uninstallerStart({ keepData: keep })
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

  const startFakeUninstall = () => {
    if (!fake) {
      void startRealUninstall()
      return
    }
    setStep('progress')
    setPct(0)
    setLine(FAKE_REMOVE[0]!)
    clearTimer()
    let n = 0
    const max = 52
    timerRef.current = setInterval(() => {
      n += 1
      const next = Math.min(100, Math.round((n / max) * 100))
      setPct(next)
      const idx = Math.min(FAKE_REMOVE.length - 1, Math.floor((n / max) * FAKE_REMOVE.length))
      setLine(FAKE_REMOVE[idx]!)
      if (next >= 100) {
        clearTimer()
        setStep('done')
      }
    }, 70)
  }

  const close = () => void window.solea.windowClose()

  return (
    <div className="sp-un" data-step={step} data-fake={fake ? '1' : '0'}>
      <div className="sp-un__grain" aria-hidden />

      <header className="sp-un__titlebar">
        <div className="sp-un__drag" role="presentation">
          <img className="sp-un__tb-ico" src={logoUrl} alt="" draggable={false} />
          <span className="sp-un__tb-title">{t('uninstaller.windowTitle')}</span>
          {fake ? <span className="sp-un__tb-badge">{t('uninstaller.fakeBadge')}</span> : null}
        </div>
        <div className="sp-un__win">
          <button
            type="button"
            className="sp-un__win-btn"
            aria-label={t('titlebar.minimize')}
            onClick={() => void window.solea.windowMinimize()}
          >
            <svg viewBox="0 0 12 12" aria-hidden>
              <path d="M2 6h8" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className="sp-un__win-btn sp-un__win-btn--close"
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

      <div className="sp-un__shell">
        <aside className="sp-un__brand" aria-hidden>
          <div className="sp-un__brand-wash" />
          <div className="sp-un__brand-mesh" />
          {orbs.map((o) => (
            <span
              key={o.id}
              className="sp-un__orb"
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
          <div className="sp-un__brand-core">
            <div className="sp-un__logo-ring">
              <img className="sp-un__brand-logo" src={logoUrl} alt="" draggable={false} />
            </div>
            <p className="sp-un__brand-name">SOLEA PIXEL</p>
            <p className="sp-un__brand-sub">{t('uninstaller.brandSub')}</p>
          </div>
          <ol className="sp-un__steps">
            {STEPS.map((id, i) => (
              <li
                key={id}
                className={`sp-un__step${step === id ? ' is-active' : ''}${
                  stepIndex > i ? ' is-done' : ''
                }`}
              >
                <span className="sp-un__step-rail" aria-hidden>
                  <span className="sp-un__step-dot" />
                  {i < STEPS.length - 1 ? <span className="sp-un__step-line" /> : null}
                </span>
                <span className="sp-un__step-label">{t(`uninstaller.step.${id}`)}</span>
              </li>
            ))}
          </ol>
        </aside>

        <main className="sp-un__main">
          <div className="sp-un__progress-top" aria-hidden>
            <div
              className="sp-un__progress-top-fill"
              style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          <div className="sp-un__content" key={step}>
            {step === 'welcome' ? (
              <>
                <p className="sp-un__eyebrow">{t('uninstaller.welcomeEyebrow')}</p>
                <h1 className="sp-un__h1">{t('uninstaller.welcomeTitle')}</h1>
                <p className="sp-un__lead">{t('uninstaller.welcomeLead')}</p>
                <ul className="sp-un__bullets">
                  <li>
                    <span className="sp-un__bullet-ico" aria-hidden>
                      01
                    </span>
                    <span>{t('uninstaller.bullet1')}</span>
                  </li>
                  <li>
                    <span className="sp-un__bullet-ico" aria-hidden>
                      02
                    </span>
                    <span>{t('uninstaller.bullet2')}</span>
                  </li>
                  <li>
                    <span className="sp-un__bullet-ico" aria-hidden>
                      03
                    </span>
                    <span>{t('uninstaller.bullet3')}</span>
                  </li>
                </ul>
                {fake ? <p className="sp-un__hint">{t('uninstaller.fakeHint')}</p> : null}
              </>
            ) : null}

            {step === 'options' ? (
              <>
                <p className="sp-un__eyebrow">{t('uninstaller.optionsEyebrow')}</p>
                <h1 className="sp-un__h1">{t('uninstaller.optionsTitle')}</h1>
                <p className="sp-un__lead">{fake ? t('uninstaller.optionsLead') : t('uninstaller.optionsLeadReal')}</p>
                <label className={`sp-un__check${keepData ? ' is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={keepData}
                    onChange={(e) => setKeepData(e.target.checked)}
                  />
                  <span className="sp-un__check-box" aria-hidden />
                  <span>{t('uninstaller.keepData')}</span>
                </label>
                <p className="sp-un__hint">
                  {keepData
                    ? t(fake ? 'uninstaller.keepDataHint' : 'uninstaller.keepDataHintReal')
                    : t(fake ? 'uninstaller.removeDataHint' : 'uninstaller.removeDataHintReal')}
                </p>
              </>
            ) : null}

            {error ? <p className="sp-un__hint">{error}</p> : null}
            {step === 'progress' ? (
              <>
                <p className="sp-un__eyebrow">{t('uninstaller.progressEyebrow')}</p>
                <h1 className="sp-un__h1">{t('uninstaller.progressTitle')}</h1>
                <p className="sp-un__lead">{fake ? t('uninstaller.progressLead') : t('uninstaller.progressLeadReal')}</p>
                <div className="sp-un__ring-wrap">
                  <svg className="sp-un__ring" viewBox="0 0 120 120" aria-hidden>
                    <circle className="sp-un__ring-bg" cx="60" cy="60" r="52" />
                    <circle
                      className="sp-un__ring-fg"
                      cx="60"
                      cy="60"
                      r="52"
                      style={{
                        strokeDasharray: `${2 * Math.PI * 52}`,
                        strokeDashoffset: `${2 * Math.PI * 52 * (1 - pct / 100)}`
                      }}
                    />
                  </svg>
                  <div className="sp-un__ring-label">
                    <strong>{pct}%</strong>
                  </div>
                </div>
                <div
                  className="sp-un__track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <div className="sp-un__fill" style={{ width: `${pct}%` }} />
                </div>
                <p className="sp-un__file" title={line}>
                  {line}
                </p>
              </>
            ) : null}

            {step === 'done' ? (
              <div className="sp-un__done">
                <div className="sp-un__done-mark" aria-hidden>
                  <svg viewBox="0 0 48 48" fill="none">
                    <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="2.2" />
                    <path
                      d="M16 16l16 16M32 16L16 32"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <p className="sp-un__eyebrow">{t('uninstaller.doneEyebrow')}</p>
                <h1 className="sp-un__h1">{t('uninstaller.doneTitle')}</h1>
                <p className="sp-un__lead">{fake ? t('uninstaller.doneLead') : t('uninstaller.doneLeadReal')}</p>
                {fake ? <p className="sp-un__hint">{t('uninstaller.fakeHint')}</p> : null}
              </div>
            ) : null}
          </div>

          <footer className="sp-un__foot">
            <span className="sp-un__ver">Solea Pixel {version}</span>
            <div className="sp-un__actions">
              {step === 'welcome' ? (
                <>
                  <button type="button" className="sp-un__btn sp-un__btn--ghost" onClick={close}>
                    {t('uninstaller.cancel')}
                  </button>
                  <button
                    type="button"
                    className="sp-un__btn sp-un__btn--danger"
                    onClick={() => setStep('options')}
                  >
                    {t('uninstaller.next')}
                  </button>
                </>
              ) : null}
              {step === 'options' ? (
                <>
                  <button
                    type="button"
                    className="sp-un__btn sp-un__btn--ghost"
                    onClick={() => setStep('welcome')}
                  >
                    {t('uninstaller.back')}
                  </button>
                  <button
                    type="button"
                    className="sp-un__btn sp-un__btn--danger"
                    onClick={startFakeUninstall}
                  >
                    {t('uninstaller.uninstall')}
                  </button>
                </>
              ) : null}
              {step === 'done' ? (
                <button type="button" className="sp-un__btn sp-un__btn--danger" onClick={close}>
                  {t('uninstaller.finish')}
                </button>
              ) : null}
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
