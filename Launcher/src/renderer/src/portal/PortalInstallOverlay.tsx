/** PORTAL UI — glass install / download progress overlay */
import { createPortal } from 'react-dom'

type Props = {
  t: (key: string, vars?: Record<string, string | number>) => string
  title: string
  line: string
  percent: number
  indeterminate?: boolean
  formatPercent: (n: number) => string
  mode?: 'install' | 'download' | 'uninstall'
}

export function PortalInstallOverlay({
  t,
  title,
  line,
  percent,
  indeterminate,
  formatPercent,
  mode = 'install'
}: Props) {
  const pct = Math.max(0, Math.min(100, percent))
  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className={`portal-install-overlay portal-install-overlay--${mode}`}
      role="status"
      aria-live="polite"
    >
      <div className="portal-install-overlay__panel">
        <div className="portal-install-overlay__head">
          <p className="portal-install-overlay__eyebrow">
            {mode === 'download'
              ? t('portal.install.downloadEyebrow')
              : mode === 'uninstall'
                ? t('globalProgress.uninstalling')
                : t('portal.install.eyebrow')}
          </p>
          <h2 className="portal-install-overlay__title">{title}</h2>
        </div>
        <div
          className={`portal-install-overlay__track${
            indeterminate ? ' portal-install-overlay__track--indeterminate' : ''
          }`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={indeterminate ? undefined : pct}
          aria-label={t('install.progressAria')}
          aria-valuetext={indeterminate ? line : `${line} — ${formatPercent(pct)}`}
        >
          <div
            className="portal-install-overlay__fill"
            style={
              indeterminate
                ? undefined
                : { width: `${pct}%`, minWidth: pct > 0 ? '0.55rem' : 0 }
            }
          />
        </div>
        <div className="portal-install-overlay__meta">
          <span className="portal-install-overlay__line" title={line || undefined}>
            {line || t('portal.install.working')}
          </span>
          {!indeterminate ? (
            <span className="portal-install-overlay__pct" aria-hidden>
              {formatPercent(pct)}
            </span>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  )
}
