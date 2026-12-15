/** PORTAL UI — neige Noël (temporaire, cette màj uniquement). */
import { useMemo, type CSSProperties } from 'react'
import flake1 from '../assets/fx/snow/flake1.png'
import flake2 from '../assets/fx/snow/flake2.png'
import flake3 from '../assets/fx/snow/flake3.png'
import flake4 from '../assets/fx/snow/flake4.png'
import flake5 from '../assets/fx/snow/flake5.png'
import flake6 from '../assets/fx/snow/flake6.png'

const FLAKE_SRCS = [flake1, flake2, flake3, flake4, flake5, flake6]

type Flake = {
  id: number
  src: string
  left: number
  size: number
  duration: number
  delay: number
  drift: number
  spin: number
  opacity: number
}

function buildFlakes(count: number): Flake[] {
  const out: Flake[] = []
  for (let i = 0; i < count; i++) {
    const seed = (i * 7919) % 9973
    const r = (n: number) => ((seed * (n + 3)) % 1000) / 1000
    out.push({
      id: i,
      src: FLAKE_SRCS[i % FLAKE_SRCS.length]!,
      left: r(1) * 100,
      size: 10 + r(2) * 18,
      duration: 9 + r(3) * 14,
      delay: -(r(4) * 16),
      drift: (r(5) - 0.5) * 70,
      spin: (r(6) > 0.5 ? 1 : -1) * (120 + r(7) * 240),
      opacity: 0.45 + r(8) * 0.5
    })
  }
  return out
}

type Props = {
  enabled: boolean
  reduceMotion?: boolean
}

export function PortalXmasSnow({ enabled, reduceMotion }: Props) {
  const flakes = useMemo(() => buildFlakes(48), [])

  if (!enabled || reduceMotion) return null

  return (
    <div className="portal-xmas-snow" aria-hidden>
      {flakes.map((f) => (
        <img
          key={f.id}
          src={f.src}
          alt=""
          className="portal-xmas-snow__flake"
          draggable={false}
            style={
              {
                left: `${f.left}%`,
                width: `${f.size}px`,
                height: `${f.size}px`,
                opacity: f.opacity,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
                ['--xmas-drift' as string]: `${f.drift}px`,
                ['--xmas-spin' as string]: `${f.spin}deg`
              } as CSSProperties
            }
        />
      ))}
    </div>
  )
}
