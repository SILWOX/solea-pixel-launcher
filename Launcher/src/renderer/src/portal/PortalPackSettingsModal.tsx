/** PORTAL UI 26.1 — modpack settings as glass popup */
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useFocusTrap } from '../a11y/useFocusTrap'

type Props = {
  open: boolean
  title: string
  packName: string
  packIcon: string
  t: (key: string, vars?: Record<string, string | number>) => string
  children: ReactNode
  footerExtra?: ReactNode
  onClose: () => void
  onSave: () => void
  onReset: () => void
  resetDisabled?: boolean
  resetDisabledHint?: string
}

export function PortalPackSettingsModal({
  open,
  title,
  packName,
  packIcon,
  t,
  children,
  footerExtra,
  onClose,
  onSave,
  onReset,
  resetDisabled,
  resetDisabledHint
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

  return createPortal(
    <div
      className="portal-pack-settings-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        className="portal-pack-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="portal-pack-settings-title"
      >
        <header className="portal-pack-settings-modal__head">
          <div className="portal-pack-settings-modal__brand">
            <img src={packIcon} alt="" className="portal-pack-settings-modal__icon" />
            <div>
              <p className="portal-pack-settings-modal__eyebrow">{title}</p>
              <h2 id="portal-pack-settings-title" className="portal-pack-settings-modal__title">
                {packName}
              </h2>
            </div>
          </div>
          <button
            type="button"
            className="portal-pack-settings-modal__close portal-rift-hover"
            aria-label={t('portal.packSettingsClose')}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="portal-pack-settings-modal__body">{children}</div>

        <footer className="portal-pack-settings-modal__foot">
          {footerExtra}
          <div className="portal-pack-settings-modal__actions">
            <button
              type="button"
              className="btn-save portal-pack-settings-modal__save portal-rift-hover"
              onClick={onSave}
            >
              {t('settings.save')}
            </button>
            <button
              type="button"
              className="btn-muted portal-rift-hover"
              disabled={resetDisabled}
              title={resetDisabled ? resetDisabledHint : undefined}
              onClick={onReset}
            >
              {t('settings.reset')}
            </button>
            <button type="button" className="btn-muted portal-rift-hover" onClick={onClose}>
              {t('portal.packSettingsClose')}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  )
}
