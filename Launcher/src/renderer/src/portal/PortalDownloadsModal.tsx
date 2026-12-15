/** PORTAL UI — file d’attente téléchargements / mises à jour */
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../a11y/useFocusTrap'
import { PortalIconDownload, PortalIconPause, PortalIconPlayMini } from './PortalIcons'

export type PortalDownloadJob = {
  jobId: string
  packId: string
  packName: string
  kind: 'install' | 'update'
  status: 'queued' | 'running' | 'paused' | 'done' | 'error'
  pct: number
  line: string
  error?: string
  finishedAt?: number
}

export type PortalDownloadRecent = {
  id: string
  packId: string
  packName: string
  kind: 'install' | 'update'
  finishedAt: number
  ok: boolean
}

type Props = {
  open: boolean
  t: (key: string, vars?: Record<string, string | number>) => string
  jobs: PortalDownloadJob[]
  recent: PortalDownloadRecent[]
  formatPercent: (n: number) => string
  onClose: () => void
  onPauseJob: (jobId: string) => void
  onResumeJob: (jobId: string) => void
  onRemoveQueued: (jobId: string) => void
  onClearRecent: () => void
}

export function PortalDownloadsModal({
  open,
  t,
  jobs,
  recent,
  formatPercent,
  onClose,
  onPauseJob,
  onResumeJob,
  onRemoveQueued,
  onClearRecent
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  useFocusTrap(open, panelRef, { onEscape: onClose })

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open || typeof document === 'undefined') return null

  const active = jobs.filter((j) => j.status === 'running' || j.status === 'paused' || j.status === 'queued')
  const hasActive = active.length > 0

  return createPortal(
    <div
      className="portal-downloads-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className="portal-downloads-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-downloads-title"
      >
        <header className="portal-downloads-modal__head">
          <div className="portal-downloads-modal__brand">
            <span className="portal-downloads-modal__icon-wrap" aria-hidden>
              <PortalIconDownload className="portal-downloads-modal__icon" />
            </span>
            <div>
              <p className="portal-downloads-modal__eyebrow">{t('portal.downloads.eyebrow')}</p>
              <h2 id="portal-downloads-title" className="portal-downloads-modal__title">
                {t('portal.downloads.title')}
              </h2>
            </div>
          </div>
          <button
            type="button"
            className="portal-downloads-modal__close portal-rift-hover"
            aria-label={t('portal.downloads.close')}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="portal-downloads-modal__body">
          <section className="portal-downloads-section" aria-labelledby="portal-downloads-queue-h">
            <h3 id="portal-downloads-queue-h" className="portal-downloads-section__title">
              {t('portal.downloads.queueTitle')}
            </h3>
            {!hasActive ? (
              <p className="portal-downloads-empty">{t('portal.downloads.queueEmpty')}</p>
            ) : (
              <ul className="portal-downloads-list">
                {active.map((job) => (
                  <li key={job.jobId} className={`portal-downloads-row portal-downloads-row--${job.status}`}>
                    <div className="portal-downloads-row__top">
                      <div className="portal-downloads-row__text">
                        <p className="portal-downloads-row__name">{job.packName}</p>
                        <p className="portal-downloads-row__meta">
                          {job.kind === 'update'
                            ? t('portal.downloads.kindUpdate')
                            : t('portal.downloads.kindInstall')}
                          {job.status === 'queued'
                            ? ` · ${t('portal.downloads.statusQueued')}`
                            : job.status === 'paused'
                              ? ` · ${t('portal.downloads.statusPaused')}`
                              : job.line
                                ? ` · ${job.line}`
                                : ` · ${t('portal.downloads.statusRunning')}`}
                        </p>
                      </div>
                      <div className="portal-downloads-row__actions">
                        {job.status === 'running' ? (
                          <button
                            type="button"
                            className="portal-downloads-row__btn portal-rift-hover"
                            title={t('portal.downloads.pause')}
                            aria-label={t('portal.downloads.pause')}
                            onClick={() => onPauseJob(job.jobId)}
                          >
                            <PortalIconPause />
                          </button>
                        ) : null}
                        {job.status === 'paused' ? (
                          <button
                            type="button"
                            className="portal-downloads-row__btn portal-rift-hover"
                            title={t('portal.downloads.resume')}
                            aria-label={t('portal.downloads.resume')}
                            onClick={() => onResumeJob(job.jobId)}
                          >
                            <PortalIconPlayMini />
                          </button>
                        ) : null}
                        {job.status === 'queued' ? (
                          <button
                            type="button"
                            className="portal-downloads-row__btn portal-downloads-row__btn--ghost portal-rift-hover"
                            title={t('portal.downloads.remove')}
                            aria-label={t('portal.downloads.remove')}
                            onClick={() => onRemoveQueued(job.jobId)}
                          >
                            ×
                          </button>
                        ) : null}
                      </div>
                    </div>
                    {job.status === 'running' || job.status === 'paused' ? (
                      <div
                        className={`portal-downloads-row__track${
                          job.status === 'paused' ? ' is-paused' : ''
                        }`}
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={job.pct}
                      >
                        <div
                          className="portal-downloads-row__fill"
                          style={{ width: `${Math.max(0, Math.min(100, job.pct))}%` }}
                        />
                        <span className="portal-downloads-row__pct">{formatPercent(job.pct)}</span>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="portal-downloads-section" aria-labelledby="portal-downloads-recent-h">
            <div className="portal-downloads-section__head">
              <h3 id="portal-downloads-recent-h" className="portal-downloads-section__title">
                {t('portal.downloads.recentTitle')}
              </h3>
              {recent.length > 0 ? (
                <button
                  type="button"
                  className="portal-downloads-section__clear portal-rift-hover"
                  onClick={onClearRecent}
                >
                  {t('portal.downloads.clearRecent')}
                </button>
              ) : null}
            </div>
            {recent.length === 0 ? (
              <p className="portal-downloads-empty">{t('portal.downloads.recentEmpty')}</p>
            ) : (
              <ul className="portal-downloads-list portal-downloads-list--recent">
                {recent.map((r) => (
                  <li key={r.id} className="portal-downloads-row portal-downloads-row--recent">
                    <div className="portal-downloads-row__text">
                      <p className="portal-downloads-row__name">{r.packName}</p>
                      <p className="portal-downloads-row__meta">
                        {r.ok
                          ? r.kind === 'update'
                            ? t('portal.downloads.recentUpdateOk')
                            : t('portal.downloads.recentInstallOk')
                          : t('portal.downloads.recentFail')}
                        {' · '}
                        {new Date(r.finishedAt).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body
  )
}
