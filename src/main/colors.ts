import { nativeImage } from 'electron'
import type { Palette } from '@shared/types'

/** Album-cover colour matching: picks a vivid highlight + a soft secondary. */

type RGB = [number, number, number]

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number): string => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

const cache = new Map<string, Palette>()

export async function paletteFromUrl(url: string): Promise<Palette | null> {
  if (cache.has(url)) return cache.get(url)!
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) })
    if (!r.ok) return null
    const buf = Buffer.from(await r.arrayBuffer())
    const p = paletteFromBuffer(buf)
    if (p) cache.set(url, p)
    return p
  } catch {
    return null
  }
}

export function paletteFromBuffer(buf: Buffer): Palette | null {
  const img = nativeImage.createFromBuffer(buf)
  if (img.isEmpty()) return null
  const small = img.resize({ width: 40, height: 40, quality: 'good' })
  const bmp = small.toBitmap() // BGRA
  const buckets = new Map<string, { n: number; rgb: [number, number, number] }>()
  for (let i = 0; i + 3 < bmp.length; i += 4) {
    const b = bmp[i]
    const g = bmp[i + 1]
    const r = bmp[i + 2]
    const key = `${r >> 4},${g >> 4},${b >> 4}`
    const e = buckets.get(key)
    if (e) {
      e.n++
      e.rgb[0] += r
      e.rgb[1] += g
      e.rgb[2] += b
    } else buckets.set(key, { n: 1, rgb: [r, g, b] })
  }
  const colors = [...buckets.values()].map((e) => {
    const rgb: RGB = [e.rgb[0] / e.n, e.rgb[1] / e.n, e.rgb[2] / e.n]
    return { n: e.n, rgb, hsl: rgbToHsl(rgb) }
  })
  if (!colors.length) return null
  // Vivid: count weighted by saturation, avoiding near-black/near-white.
  const vivid = [...colors].sort((a, b) => score(b) - score(a))[0]
  const dominant = [...colors].sort((a, b) => b.n - a.n)[0]
  let [h, s] = vivid.hsl
  if (s < 0.15) {
    // greyscale cover → warm neutral highlight
    return { text: '#ffffff', highlight: hslToHex(h, 0.12, 0.85), secondary: '#9ca3af' }
  }
  s = Math.min(1, Math.max(0.55, s))
  const highlight = hslToHex(h, s, 0.68)
  const [dh, ds] = dominant.hsl
  const secondary = hslToHex(ds > 0.12 ? dh : h, Math.min(0.35, Math.max(0.12, ds)), 0.72)
  const text = hslToHex(h, 0.25, 0.96)
  return { text, highlight, secondary }
}

function score(c: { n: number; hsl: [number, number, number] }): number {
  const [, s, l] = c.hsl
  if (l < 0.12 || l > 0.92) return 0
  return c.n * (s * s) * (1 - Math.abs(l - 0.55))
}
