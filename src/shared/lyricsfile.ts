import { parse as parseYaml } from 'yaml'
import type { LyricLine, Lyrics } from './types'

const num = (v: unknown): number | undefined => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && isFinite(+v) ? +v : undefined)

/**
 * LRCLIB's Lyricsfile (YAML) carries word timings under lines[].words when
 * `hasWordSync` is true. Parsed tolerantly (ms or seconds, a few field spellings).
 */
export function parseLyricsfile(yamlText: string, source: string): Lyrics | null {
  let doc: any
  try {
    doc = parseYaml(yamlText)
  } catch {
    return null
  }
  const rawLines: any[] = Array.isArray(doc?.lines) ? doc.lines : []
  if (!rawLines.length) return null
  const t = (o: any, ...keys: string[]): number | undefined => {
    for (const k of keys) {
      const v = num(o?.[k])
      if (v !== undefined) return k.endsWith('_ms') || k.endsWith('Ms') ? v : v < 36000 && !Number.isInteger(v) ? v * 1000 : v
    }
    return undefined
  }
  const offset = num(doc?.metadata?.offset_ms) ?? 0
  const lines: LyricLine[] = []
  let words = 0
  for (const l of rawLines) {
    const text = String(l?.text ?? '').trim()
    const start = t(l, 'start_ms', 'startMs', 'start', 'time')
    if (!text || start === undefined) continue
    const ws: any[] = Array.isArray(l?.words) ? l.words : []
    const parsedWords = ws
      .map((w) => ({
        text: String(w?.text ?? w?.word ?? w?.t ?? '').trim(),
        start: t(w, 'start_ms', 'startMs', 'start', 'time'),
        end: t(w, 'end_ms', 'endMs', 'end')
      }))
      .filter((w) => w.text && w.start !== undefined) as { text: string; start: number; end?: number }[]
    if (!parsedWords.length) return null // mixed files: fall back to LRC parsing
    words += parsedWords.length
    const lineEnd = t(l, 'end_ms', 'endMs', 'end')
    const finalWords = parsedWords.map((w, i) => {
      const next = parsedWords[i + 1]
      const end = w.end ?? (next ? next.start : (lineEnd ?? w.start + 400))
      return { text: w.text, start: w.start - offset, end: Math.max(w.start + 60, end) - offset }
    })
    lines.push({
      text: finalWords.map((w) => w.text).join(' '),
      start: Math.min(start, finalWords[0].start + offset) - offset,
      end: Math.max(lineEnd ?? 0, finalWords[finalWords.length - 1].end + offset) - offset,
      words: finalWords
    })
  }
  if (!lines.length || !words) return null
  lines.sort((a, b) => a.start - b.start)
  return { lines, timing: 'word', source }
}

