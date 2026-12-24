import type { LyricLine, LyricWord, Lyrics } from './types'

/**
 * LRC parsing + word timing estimation.
 *
 * Supports:
 *  - standard LRC:      [00:12.50]line text
 *  - multi-stamp lines: [00:12.50][01:40.20]chorus line
 *  - enhanced LRC:      [00:12.50]<00:12.50>First <00:13.00>word <00:13.40>here
 *  - [offset:+/-ms] tag
 *
 * When only line timings exist we estimate each word's timing from syllable
 * weights, so every style can light words one by one.
 */

const LINE_STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g
const WORD_STAMP = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g

function toMs(m: string, s: string, frac?: string): number {
  let ms = 0
  if (frac) ms = frac.length === 3 ? +frac : frac.length === 2 ? +frac * 10 : +frac * 100
  return (+m * 60 + +s) * 1000 + ms
}

export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-zÀ-ɏ']/g, '')
  if (!w) {
    // non-latin scripts: approximate by character count
    const len = [...word.replace(/\s/g, '')].length
    return Math.max(1, Math.round(len / 2))
  }
  if (w.length <= 3) return 1
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouyÀ-ɏ]{1,2}/g)
  return Math.max(1, groups ? groups.length : 1)
}

interface RawLine {
  start: number
  text: string
  words?: { text: string; start: number }[]
}

function splitWords(text: string): string[] {
  return text.split(/\s+/).filter(Boolean)
}

/** Distribute word timings across [start, end] using syllable weights. */
export function estimateWords(text: string, start: number, end: number): LyricWord[] {
  const words = splitWords(text)
  if (!words.length) return []
  const weights = words.map((w) => {
    let wt = syllables(w) + 0.35
    if (/[,;:.!?…—-]$/.test(w)) wt += 0.3 // tiny breath after punctuation
    return wt
  })
  const total = weights.reduce((a, b) => a + b, 0)
  const span = Math.max(1, end - start)
  const out: LyricWord[] = []
  let t = start
  words.forEach((w, i) => {
    const d = (weights[i] / total) * span
    out.push({ text: w, start: Math.round(t), end: Math.round(t + d) })
    t += d
  })
  out[out.length - 1].end = end
  return out
}

/** How long a line "naturally" takes to sing. */
function naturalDuration(text: string): number {
  const syl = splitWords(text).reduce((a, w) => a + syllables(w), 0)
  return Math.max(700, syl * 240 + 350)
}

export function parseLrc(lrc: string, source = 'lrc', songDurationMs = 0): Lyrics {
  let offset = 0
  const raw: RawLine[] = []
  let sawWordStamps = false

  for (const rawLine of lrc.split(/\r?\n/)) {
    const off = rawLine.match(/^\[offset:\s*([+-]?\d+)\]/i)
    if (off) {
      offset = +off[1]
      continue
    }
    const stamps: number[] = []
    LINE_STAMP.lastIndex = 0
    let m: RegExpExecArray | null
    let lastIdx = 0
    while ((m = LINE_STAMP.exec(rawLine)) && m.index === lastIdx) {
      stamps.push(toMs(m[1], m[2], m[3]))
      lastIdx = LINE_STAMP.lastIndex
    }
    if (!stamps.length) continue
    const body = rawLine.slice(lastIdx).trim()

    // enhanced word stamps
    let words: RawLine['words']
    if (WORD_STAMP.test(body)) {
      WORD_STAMP.lastIndex = 0
      sawWordStamps = true
      words = []
      const parts = body.split(WORD_STAMP)
      // parts: [pre, m, s, frac, text, m, s, frac, text ...]
      for (let i = 1; i + 3 < parts.length + 1; i += 4) {
        const t = toMs(parts[i], parts[i + 1], parts[i + 2])
        const txt = (parts[i + 3] ?? '').trim()
        if (!txt) {
          // a trailing stamp marks the end of the previous word
          if (words.length) (words[words.length - 1] as any).end = t
          continue
        }
        for (const piece of splitWords(txt)) words.push({ text: piece, start: t })
      }
    }
    const text = words ? words.map((w) => w.text).join(' ') : body
    for (const s of stamps) raw.push({ start: s, text, words })
  }

  raw.sort((a, b) => a.start - b.start)

  const lines: LyricLine[] = []
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i]
    if (!r.text || /^[♪♫\s]*$/.test(r.text)) continue
    const start = Math.max(0, r.start - offset)
    const nextRaw = raw[i + 1]
    const nextStart = nextRaw ? nextRaw.start - offset : Math.max(start + naturalDuration(r.text) * 1.5, songDurationMs || 0)
    const available = Math.max(300, nextStart - start)
    const natural = naturalDuration(r.text)
    let end: number
    if (available <= natural * 1.8) end = start + available * 0.94
    else end = start + Math.min(available - 150, natural * 1.45)

    let words: LyricWord[]
    if (r.words && r.words.length) {
      words = r.words.map((w, j) => {
        const ws = Math.max(0, w.start - offset)
        const explicitEnd = (w as any).end as number | undefined
        const nextW = r.words![j + 1]
        const we = explicitEnd != null ? explicitEnd - offset : nextW ? nextW.start - offset : Math.max(ws + 250, end)
        return { text: w.text, start: ws, end: Math.max(ws + 60, we) }
      })
      end = Math.max(end, words[words.length - 1].end)
    } else {
      words = estimateWords(r.text, start, end)
    }
    lines.push({ text: r.text, start, end: Math.round(end), words })
  }

  return { lines, timing: sawWordStamps ? 'word' : lines.length ? 'line' : 'none', source }
}

/** Plain (unsynced) lyrics can't be shown word-by-word; we return none. */
export function emptyLyrics(source: string): Lyrics {
  return { lines: [], timing: 'none', source }
}
