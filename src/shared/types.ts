// Shared types between the main process and renderer windows.

export interface LyricWord {
  text: string
  start: number // ms
  end: number // ms
}

export interface LyricLine {
  text: string
  start: number // ms
  end: number // ms
  words: LyricWord[]
}

export type LyricTiming = 'word' | 'line' | 'none'

export interface Lyrics {
  lines: LyricLine[]
  timing: LyricTiming // what the source provided ('line' = we estimated the words)
  source: string
}

export interface Track {
  id: string // stable key: spotify id or "title|artist"
  title: string
  artist: string
  album: string
  durationMs: number
  artUrl?: string
}

export type SourceName = 'spotify' | 'system'

export interface Playback {
  track: Track | null
  playing: boolean
  /** Song position (ms) measured at `at` (Date.now() epoch ms). */
  positionMs: number
  at: number
  source: SourceName | null
  app?: string // e.g. "Spotify.exe" from system media controls
}

export interface Palette {
  text: string
  highlight: string
  secondary: string
}

export interface DisplayInfo {
  id: number
  label: string
  primary: boolean
  width: number
  height: number
}

export type FontKey = 'sans' | 'rounded' | 'serif' | 'neue' | 'geo' | 'futura' | 'didot'
export type Placement = 'center' | 'lower' | 'upper'
export type StageBg = 'art' | 'gradient' | 'black'

export interface Settings {
  style: string
  pinned: string[]
  size: number // 0.5 .. 2
  font: FontKey
  showLyrics: boolean
  keepAwake: boolean
  displays: Record<string, boolean> // display id -> enabled (missing = primary only)
  placement: Placement
  matchAlbum: boolean
  colors: Palette
  spotifyClientId: string
  hideWhenAppFocused: boolean
  stageBg: StageBg
}

export interface SpotifyStatus {
  configured: boolean // client id present
  connected: boolean // tokens present
  user?: string
  error?: string
}

export interface PlayerStatus {
  spotify: SpotifyStatus & { running: boolean }
  system: { available: boolean; running: boolean; app?: string; error?: string }
  lyricsState: 'idle' | 'searching' | 'found' | 'missing' | 'error'
  lyricsTiming: LyricTiming
  lyricsSource?: string
}

export interface AppState {
  settings: Settings
  playback: Playback
  lyrics: Lyrics | null
  albumPalette: Palette | null
  offsetMs: number // per-song nudge, resets on track change
  status: PlayerStatus
  displays: DisplayInfo[]
  appFocused: boolean
  stageOpen: boolean
  platform: string
}

export const DEFAULT_COLORS: Palette = {
  text: '#ffffff',
  highlight: '#ffd36e',
  secondary: '#9aa3b2'
}

export const DEFAULT_SETTINGS: Settings = {
  style: 'fisheye',
  pinned: ['fisheye', 'codestyle', 'branches'],
  size: 1,
  font: 'sans',
  showLyrics: true,
  keepAwake: true,
  displays: {},
  placement: 'center',
  matchAlbum: true,
  colors: DEFAULT_COLORS,
  spotifyClientId: '',
  hideWhenAppFocused: true,
  stageBg: 'art'
}

export const SPOTIFY_REDIRECT_PORT = 8898
export const SPOTIFY_REDIRECT_URI = `http://127.0.0.1:${SPOTIFY_REDIRECT_PORT}/callback`
