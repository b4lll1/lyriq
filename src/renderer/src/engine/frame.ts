import type { LyricLine, LyricWord, Lyrics } from '@shared/types'

/** Everything a style needs to draw one moment of a song. */
export interface Frame {
  t: number
  lines: LyricLine[]
  li: number // current line index (-1 before the first line)
  line: LyricLine | null
  prevLine: LyricLine | null
  nextLine: LyricLine | null
  wi: number // active word index within the line (-1 = line not started)
  wp: number // active word progress 0..1
  lineAge: number // ms since current line started
  vis: number // 0..1 overall visibility (fades between distant lines / pauses)
  flat: FlatWord[]
  gi: number // global index of the active word in `flat` (-1 none)
}

export interface FlatWord extends LyricWord {
  li: number
  wi: number
}

const flatCache = new WeakMap<LyricLine[], FlatWord[]>()

export function flatten(lines: LyricLine[]): FlatWord[] {
  let f = flatCache.get(lines)
  if (!f) {
    f = []
    lines.forEach((l, li) => l.words.forEach((w, wi) => f!.push({ ...w, li, wi })))
    flatCache.set(lines, f)
  }
  return f
}

function lastIndexAtOrBefore<T extends { start: number }>(arr: T[], t: number): number {
  let lo = 0
  let hi = arr.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (arr[mid].start <= t) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans
}

/** Linger after a line ends: stay up across short gaps, fade on long breaks. */
export function lingerAfter(line: LyricLine, next: LyricLine | null): number {
  if (!next) return 1400
  const gap = next.start - line.end
  return gap < 2200 ? gap : 1100
}

export function computeFrame(lyrics: Lyrics | null, t: number, playing = true): Frame {
  const lines = lyrics?.lines ?? []
  const flat = flatten(lines)
  const li = lastIndexAtOrBefore(lines, t)
  const line = li >= 0 ? lines[li] : null
  const nextLine = lines[li + 1] ?? null
  const prevLine = li > 0 ? lines[li - 1] : null

  let wi = -1
  let wp = 0
  if (line) {
    wi = lastIndexAtOrBefore(line.words, t)
    if (wi >= 0) {
      const w = line.words[wi]
      wp = Math.min(1, Math.max(0, (t - w.start) / Math.max(1, w.end - w.start)))
    }
  }

  // visibility
  let vis = 0
  if (line) {
    const linger = lingerAfter(line, nextLine)
    const fadeIn = Math.min(1, (t - line.start + 250) / 250)
    const outStart = line.end + linger
    const fadeOut = 1 - Math.min(1, Math.max(0, (t - outStart) / 450))
    vis = Math.max(0, Math.min(fadeIn, fadeOut))
  }
  void playing

  let gi = -1
  if (line && wi >= 0) {
    let off = 0
    for (let i = 0; i < li; i++) off += lines[i].words.length
    gi = off + wi
  }

  return { t, lines, li, line, prevLine, nextLine, wi, wp, lineAge: line ? t - line.start : 0, vis, flat, gi }
}

// ───────────── math helpers used by styles ─────────────

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t), 3)
export const easeInOutCubic = (t: number): number => {
  t = clamp(t)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}
export const easeOutBack = (t: number, s = 1.70158): number => {
  t = clamp(t)
  const c3 = s + 1
  return 1 + c3 * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)
}
export const easeOutExpo = (t: number): number => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)))
export const smooth = (t: number): number => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}

export function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function withAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6)
  const n = parseInt(full, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${clamp(a)})`
}

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.replace('#', '').slice(0, 6), 16)
  const pb = parseInt(b.replace('#', '').slice(0, 6), 16)
  const ch = (s: number): number => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, clamp(t)))
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}

// ───────────── text measurement ─────────────

let measureCtx: CanvasRenderingContext2D | null = null
const measureCache = new Map<string, number>()
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.addEventListener?.('loadingdone', () => measureCache.clear())
}

export function measure(text: string, sizePx: number, family: string, weight = 600): number {
  const key = `${weight}|${sizePx}|${family}|${text}`
  const c = measureCache.get(key)
  if (c !== undefined) return c
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  if (!measureCtx) return text.length * sizePx * 0.55
  measureCtx.font = `${weight} ${sizePx}px ${family}`
  const w = measureCtx.measureText(text).width
  measureCache.set(key, w)
  return w
}

/** Greedy word-wrap; returns the lines of text. */
export function wrap(text: string, sizePx: number, family: string, maxWidth: number, weight = 500): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur = ''
  for (const w of words) {
    const tryLine = cur ? `${cur} ${w}` : w
    if (measure(tryLine, sizePx, family, weight) <= maxWidth || !cur) cur = tryLine
    else {
      out.push(cur)
      cur = w
    }
  }
  if (cur) out.push(cur)
  return out
}
