/** AETHER UI — transition fluide entre pages du shell (sans flash noir). */
import { useEffect, useRef, useState } from 'react'

export type ShellAppView = 'home' | 'news' | 'settings' | 'account' | 'screenshots'

export type ShellViewPhase = 'idle' | 'exit' | 'enter'

const EXIT_MS = 160
const ENTER_MS = 340

/**
 * `view` = cible de navigation (sidebar immédiate).
 * `displayView` = page réellement montée (après sortie animée).
 */
export function useShellViewTransition(view: ShellAppView, reduceMotion: boolean) {
  const [displayView, setDisplayView] = useState(view)
  const [phase, setPhase] = useState<ShellViewPhase>('idle')
  const exitTimer = useRef(0)
  const enterTimer = useRef(0)
  const displayRef = useRef(displayView)
  displayRef.current = displayView

  useEffect(() => {
    if (view === displayRef.current) return

    window.clearTimeout(exitTimer.current)
    window.clearTimeout(enterTimer.current)

    if (reduceMotion) {
      setDisplayView(view)
      setPhase('idle')
      return
    }

    setPhase('exit')
    exitTimer.current = window.setTimeout(() => {
      setDisplayView(view)
      setPhase('enter')
      enterTimer.current = window.setTimeout(() => {
        setPhase('idle')
      }, ENTER_MS)
    }, EXIT_MS)

    return () => {
      window.clearTimeout(exitTimer.current)
      window.clearTimeout(enterTimer.current)
    }
  }, [view, reduceMotion])

  return { displayView, phase }
}
