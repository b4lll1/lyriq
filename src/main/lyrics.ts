import { app } from 'electron'
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { parseLrc } from '@shared/lrc'
import { parseLyricsfile } from '@shared/lyricsfile'
import type { Lyrics, Track } from '@shared/types'

/**
 * Lyrics pipeline. Providers are tried in order; the first synced result wins.
 * Results (including misses) are cached on disk so each song is fetched once.
 */

const UA = 'Lyriq/1.0 (personal desktop lyrics overlay)'
const MISS_TTL = 3 * 24 * 3600 * 1000

/** What a provider found: LRC text, optionally a word-synced Lyricsfile (YAML). */
interface Found {
  lrc: string
  lyricsfile?: string
}

interface Provider {
  name: string
  fetch(track: Track): Promise<Found | null>
}

function toLyrics(found: { lrc: string; lyricsfile?: string }, source: string, durationMs: number): Lyrics {
  if (found.lyricsfile) {
    const l = parseLyricsfile(found.lyricsfile, source)
    if (l) return l
  }
  return parseLrc(found.lrc, source, durationMs)
}

export function cleanTitle(t: string): string {
  return t
    .replace(/\s*[-–]\s*(\d{4}\s+)?(remaster(ed)?|live|mono|stereo|single|radio edit|edit|version|mix|demo|acoustic|bonus track|from .*|deluxe).*$/i, '')
    .replace(/\s*[([](feat\.?|ft\.?|with|prod\.?)[^)\]]*[)\]]/gi, '')
    .replace(/\s*[([](\d{4}\s+)?remaster(ed)?[^)\]]*[)\]]/gi, '')
    .trim()
}

function firstArtist(a: string): string {
  return a.split(/,|&| feat\.? | x /i)[0].trim()
}

async function getJson(url: string): Promise<any | null> {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Lrclib-Client': UA }, signal: AbortSignal.timeout(8000) })
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

const lrclib: Provider = {
  name: 'LRCLIB',
  async fetch(track) {
    const title = cleanTitle(track.title)
    const artist = firstArtist(track.artist)
    const dur = Math.round(track.durationMs / 1000)
    const base = 'https://lrclib.net/api'
    const tries: Record<string, string>[] = []
    if (dur > 0) tries.push({ track_name: title, artist_name: artist, album_name: track.album, duration: String(dur) })
    if (dur > 0) tries.push({ track_name: title, artist_name: artist, duration: String(dur) })
    const pack = (j: any): Found => ({ lrc: j.syncedLyrics, lyricsfile: j.hasWordSync && typeof j.lyricsfile === 'string' ? j.lyricsfile : undefined })
    for (const q of tries) {
      const j = await getJson(`${base}/get?${new URLSearchParams(q)}`)
      if (j?.syncedLyrics) return pack(j)
    }
    // fuzzy search, pick closest duration with synced lyrics
    const list: any[] = (await getJson(`${base}/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`)) ?? []
    let best: any = null
    let bestScore = Infinity
    for (const it of list) {
      if (!it.syncedLyrics) continue
      const d = dur > 0 && it.duration ? Math.abs(it.duration - dur) : 5
      if (d > 8) continue
      if (d < bestScore) {
        best = it
        bestScore = d
      }
    }
    if (best) return pack(best)
    // last resort: free-text search
    const list2: any[] = (await getJson(`${base}/search?${new URLSearchParams({ q: `${title} ${artist}` })}`)) ?? []
    const hit = list2.find((it) => it.syncedLyrics && (!dur || !it.duration || Math.abs(it.duration - dur) <= 5))
    return hit ? pack(hit) : null
  }
}

const PROVIDERS: Provider[] = [lrclib]

export class LyricsService {
  private dir = join(app.getPath('userData'), 'lyrics-cache')
  private mem = new Map<string, Lyrics>()

  constructor() {
    if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true })
  }

  private key(track: Track): string {
    return createHash('sha1')
      .update(`${cleanTitle(track.title).toLowerCase()}|${firstArtist(track.artist).toLowerCase()}`)
      .digest('hex')
  }

  async get(track: Track, force = false): Promise<Lyrics> {
    const k = this.key(track)
    if (!force && this.mem.has(k)) return this.mem.get(k)!
    const file = join(this.dir, `${k}.json`)
    if (!force && existsSync(file)) {
      try {
        const c = JSON.parse(readFileSync(file, 'utf8'))
        if (c.lrc) {
          const l = toLyrics(c, c.source, track.durationMs)
          this.mem.set(k, l)
          return l
        }
        if (c.miss && Date.now() - c.at < MISS_TTL) return { lines: [], timing: 'none', source: 'cache' }
      } catch {
        /* refetch */
      }
    }
    let lastErr: unknown
    for (const p of PROVIDERS) {
      try {
        const found = await p.fetch(track)
        if (found) {
          writeFileSync(file, JSON.stringify({ ...found, source: p.name, at: Date.now() }))
          const l = toLyrics(found, p.name, track.durationMs)
          this.mem.set(k, l)
          return l
        }
      } catch (e) {
        lastErr = e
      }
    }
    if (lastErr) throw lastErr
    writeFileSync(file, JSON.stringify({ miss: true, at: Date.now() }))
    return { lines: [], timing: 'none', source: 'none' }
  }
}
