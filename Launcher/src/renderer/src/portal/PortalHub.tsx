/** PORTAL UI 26.1 — scroll-snap hub (home + carousel) */
import { useCallback, useEffect, useRef, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  section: 'home' | 'carousel'
  onSectionChange: (s: 'home' | 'carousel') => void
}

export function PortalHub({ children, section, onSectionChange }: Props) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const lockRef = useRef(false)

  const scrollToSection = useCallback((next: 'home' | 'carousel') => {
    const root = scrollerRef.current
    if (!root) return
    const el = root.querySelector<HTMLElement>(`[data-portal-section="${next}"]`)
    if (!el) return
    lockRef.current = true
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => {
      lockRef.current = false
    }, 450)
  }, [])

  useEffect(() => {
    scrollToSection(section)
  }, [section, scrollToSection])

  useEffect(() => {
    const root = scrollerRef.current
    if (!root) return

    const onScroll = () => {
      if (lockRef.current) return
      const mid = root.scrollTop + root.clientHeight * 0.35
      const nodes = root.querySelectorAll<HTMLElement>('[data-portal-section]')
      let best: 'home' | 'carousel' = 'home'
      let bestDist = Number.POSITIVE_INFINITY
      nodes.forEach((n) => {
        const id = n.dataset.portalSection
        if (id !== 'home' && id !== 'carousel') return
        const top = n.offsetTop
        const dist = Math.abs(top - mid + root.clientHeight * 0.15)
        if (dist < bestDist) {
          bestDist = dist
          best = id
        }
      })
      onSectionChange(best)
    }

    root.addEventListener('scroll', onScroll, { passive: true })
    return () => root.removeEventListener('scroll', onScroll)
  }, [onSectionChange])

  return (
    <div className="portal-shell">
      <div className="portal-scroll" ref={scrollerRef}>
        {children}
      </div>
    </div>
  )
}

export function usePortalScrollTo() {
  return {
    scrollPortalTo(section: 'home' | 'carousel') {
      const el = document.querySelector<HTMLElement>(`[data-portal-section="${section}"]`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}
