/** PORTAL UI — fake Solea Setup .exe wizard (test mode only, no disk I/O) */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Step = 'welcome' | 'options' | 'progress' | 'done'

type Props = {
  open: boolean
  t: (key: string, vars?: Record<string, string | number>) => string
  onClose: () => void
}

const FAKE_SETUP_FILES = [
  'SoleaPixelLauncher.exe',
  'resources/app.asar',
  'resources/elevate.exe',
  'locales/fr.pak',
  'locales/en-US.pak',
  'resources/assets/icon.ico',
  'Uninstall Solea Pixel Launcher.exe',
  'LICENSE.txt'
]

export function PortalFakeSetupWizard({ open, t, onClose }: Props) {
  const [step, setStep] = useState<Step>('welcome')
  const [pct, setPct] = useState(0)
  const [line, setLine] = useState('')
  const [desktopShortcut, setDesktopShortcut] = useState(true)
  const [startMenu, setStartMenu] = useState(true)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    if (!open) {
      setStep('welcome')
      setPct(0)
      setLine('')
      clearTimer()
    }
  }, [open])

  useEffect(() => () => clearTimer(), [])

  if (!open || typeof document === 'undefined') return null

  const startInstall = () => {
    setStep('progress')
    setPct(0)
    setLine(FAKE_SETUP_FILES[0]!)
    clearTimer()
    let n = 0
    const maxSteps = 48
    timerRef.current = setInterval(() => {
      n += 1
      const next = Math.min(100, Math.round((n / maxSteps) * 100))
      setPct(next)
      const fileIdx = Math.min(
        FAKE_SETUP_FILES.length - 1,
        Math.floor((n / maxSteps) * FAKE_SETUP_FILES.length)
      )
      setLine(FAKE_SETUP_FILES[fileIdx]!)
      if (next >= 100) {
        clearTimer()
        setStep('done')
      }
    }, 75)
  }

  return createPortal(
    <div
      className="portal-fake-setup-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && step !== 'progress') onClose()
      }}
    >
      <div
        className="portal-fake-setup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-fake-setup-title"
      >
        <header className="portal-fake-setup__head">
          <div>
            <p className="portal-fake-setup__eyebrow">{t('portal.fakeSetup.eyebrow')}</p>
            <h2 id="portal-fake-setup-title" className="portal-fake-setup__brand">
              {t('portal.fakeSetup.title')}
            </h2>
          </div>
          {step !== 'progress' ? (
            <button
              type="button"
              className="portal-fake-setup__close portal-rift-hover"
              aria-label={t('portal.packSettingsClose')}
              onClick={onClose}
            >
              ×
            </button>
          ) : null}
        </header>

        <div className="portal-fake-setup__body">
          {step === 'welcome' ? (
            <>
              <p className="portal-fake-setup__lead">{t('portal.fakeSetup.welcome')}</p>
              <ul className="portal-fake-setup__list">
                <li>{t('portal.fakeSetup.bullet1')}</li>
                <li>{t('portal.fakeSetup.bullet2')}</li>
                <li>{t('portal.fakeSetup.bullet3')}</li>
              </ul>
              <p className="portal-fake-setup__hint">{t('portal.fakeSetup.firstRunHint')}</p>
            </>
          ) : null}

          {step === 'options' ? (
            <>
              <p className="portal-fake-setup__lead">{t('portal.fakeSetup.optionsLead')}</p>
              <label className="portal-fake-setup__check">
                <input
                  type="checkbox"
                  checked={desktopShortcut}
                  onChange={(e) => setDesktopShortcut(e.target.checked)}
                />
                <span>{t('portal.fakeSetup.optDesktop')}</span>
              </label>
              <label className="portal-fake-setup__check">
                <input
                  type="checkbox"
                  checked={startMenu}
                  onChange={(e) => setStartMenu(e.target.checked)}
                />
                <span>{t('portal.fakeSetup.optStartMenu')}</span>
              </label>
              <p className="portal-fake-setup__path" title={t('portal.fakeSetup.pathValue')}>
                {t('portal.fakeSetup.pathLabel')}: {t('portal.fakeSetup.pathValue')}
              </p>
            </>
          ) : null}

          {step === 'progress' ? (
            <>
              <p className="portal-fake-setup__lead">{t('portal.fakeSetup.installing')}</p>
              <div
                className="portal-fake-setup__track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct}
                aria-valuetext={`${line} — ${pct}%`}
              >
                <div
                  className="portal-fake-setup__fill"
                  style={{ width: `${pct}%`, minWidth: pct > 0 ? '0.55rem' : 0 }}
                />
              </div>
              <div className="portal-fake-setup__meta">
                <span className="portal-fake-setup__file" title={line}>
                  {line}
                </span>
                <span className="portal-fake-setup__pct">{pct}%</span>
              </div>
            </>
          ) : null}

          {step === 'done' ? (
            <>
              <p className="portal-fake-setup__lead">{t('portal.fakeSetup.done')}</p>
              <p className="portal-fake-setup__hint">{t('portal.fakeSetup.doneHint')}</p>
            </>
          ) : null}
        </div>

        <footer className="portal-fake-setup__foot">
          {step === 'welcome' ? (
            <>
              <button type="button" className="btn-muted portal-rift-hover" onClick={onClose}>
                {t('portal.fakeSetup.cancel')}
              </button>
              <button
                type="button"
                className="btn-save portal-rift-hover"
                onClick={() => setStep('options')}
              >
                {t('portal.fakeSetup.next')}
              </button>
            </>
          ) : null}
          {step === 'options' ? (
            <>
              <button
                type="button"
                className="btn-muted portal-rift-hover"
                onClick={() => setStep('welcome')}
              >
                {t('portal.fakeSetup.back')}
              </button>
              <button type="button" className="btn-save portal-rift-hover" onClick={startInstall}>
                {t('portal.fakeSetup.install')}
              </button>
            </>
          ) : null}
          {step === 'done' ? (
            <button type="button" className="btn-save portal-rift-hover" onClick={onClose}>
              {t('portal.fakeSetup.finish')}
            </button>
          ) : null}
        </footer>
      </div>
    </div>,
    document.body
  )
}
