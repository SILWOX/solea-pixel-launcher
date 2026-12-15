/** PORTAL UI | Crops propres pour tuiles skin / cape (pas d’atlas brut). */
import { useEffect, useState } from 'react'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('img'))
    img.src = src
  })
}

/** Tête frontale 8×8 (couche base) d’un skin 64×64 / 64×32. */
export async function cropSkinFaceDataUrl(skinDataUrl: string, outPx = 128): Promise<string | null> {
  try {
    const img = await loadImage(skinDataUrl)
    const sx = Math.floor(img.naturalWidth / 8)
    const sy = Math.floor(img.naturalHeight >= img.naturalWidth * 1.5 ? img.naturalWidth / 8 : img.naturalHeight / 8)
    const canvas = document.createElement('canvas')
    canvas.width = outPx
    canvas.height = outPx
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.imageSmoothingEnabled = false
    /* Base head */
    ctx.drawImage(img, sx, sy, sx, sy, 0, 0, outPx, outPx)
    /* Hat overlay if present */
    if (img.naturalWidth >= 64) {
      ctx.drawImage(img, sx * 5, sy, sx, sy, 0, 0, outPx, outPx)
    }
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

/**
 * Face avant de cape (pas les ailes d’élytre).
 * Atlas classique 64×32 : panneau ~10×16 en (1,1).
 * Atlas Mojang 46×22 (élytre) : panneau cape à gauche.
 */
export async function cropCapeFaceDataUrl(capeDataUrl: string, outW = 100, outH = 160): Promise<string | null> {
  try {
    const img = await loadImage(capeDataUrl)
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (w <= 0 || h <= 0) return null

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.imageSmoothingEnabled = false

    /* Cape front panel on classic 64×32 (and scaled) atlases — including Mojang elytra sheets */
    const scaleX = w / 64
    const scaleY = h / 32
    const sx = Math.max(0, Math.round(1 * scaleX))
    const sy = Math.max(0, Math.round(1 * scaleY))
    const sw = Math.max(1, Math.round(10 * scaleX))
    const sh = Math.max(1, Math.round(16 * scaleY))
    if (sx + sw <= w && sy + sh <= h) {
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH)
    } else {
      ctx.drawImage(img, 0, 0, w, h, 0, 0, outW, outH)
    }
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export function SkinFaceThumb({
  src,
  className,
  alt = ''
}: {
  src: string
  className?: string
  alt?: string
}) {
  const [face, setFace] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void cropSkinFaceDataUrl(src).then((u) => {
      if (alive) setFace(u)
    })
    return () => {
      alive = false
    }
  }, [src])
  return <img src={face ?? src} alt={alt} className={className} draggable={false} />
}

export function CapeFaceThumb({
  src,
  className,
  alt = ''
}: {
  src: string
  className?: string
  alt?: string
}) {
  const [face, setFace] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void cropCapeFaceDataUrl(src).then((u) => {
      if (alive) setFace(u)
    })
    return () => {
      alive = false
    }
  }, [src])
  return <img src={face ?? src} alt={alt} className={className} draggable={false} />
}
