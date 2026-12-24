import { useEffect, useState } from 'react'
import type { AppState, Settings } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/types'
import type { LyriqApi } from '@shared/api'

/**
 * Bridge to the main process. When opened in a plain browser (design preview)
 * a mock implementation keeps everything working with demo data.
 */

function makeMock(): LyriqApi {
  const listeners = new Set<(s: AppState) => void>()
  const state: AppState = {
    settings: { ...DEFAULT_SETTINGS },
    playback: { track: null, playing: false, positionMs: 0, at: Date.now(), source: null },
    lyrics: null,
    albumPalette: null,
    offsetMs: 0,
    status: {
      spotify: { configured: false, connected: false, running: false },
      system: { available: false, running: false },
      lyricsState: 'idle',
      lyricsTiming: 'none'
    },
    displays: [{ id: 1, label: 'Primary display', primary: true, width: 1920, height: 1080 }],
    appFocused: true,
    stageOpen: false,
    platform: 'browser'
  }
  const params = new URLSearchParams(location.hash.split('?')[1] ?? '')
  const forced = params.get('style')
  if (forced) state.settings.style = forced
  const emit = (): void => listeners.forEach((l) => l({ ...state, settings: { ...state.settings } }))
  return {
    getState: async () => state,
    onState: (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    onMaximized: () => () => {},
    setSettings: (p: Partial<Settings>) => {
      Object.assign(state.settings, p)
      emit()
    },
    nudge: (d) => {
      state.offsetMs += d
      emit()
    },
    resetOffset: () => {
      state.offsetMs = 0
      emit()
    },
    connectSpotify: async () => ({ ok: false, error: 'Only available in the desktop app' }),
    disconnectSpotify: () => {},
    refreshLyrics: () => {},
    minimize: () => {},
    maximize: () => {},
    close: () => {},
    quit: () => {},
    openExternal: (u) => window.open(u, '_blank'),
    getLoginItem: async () => false,
    setLoginItem: () => {},
    openStage: () => {
      location.hash = '/stage'
      location.reload()
    },
    closeStage: () => {
      location.hash = '/main'
      location.reload()
    },
    toggleStageFullscreen: () => {
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(() => {})
    }
  }
}

export const api: LyriqApi = window.lyriq ?? makeMock()

export function useAppState(): AppState | null {
  const [s, setS] = useState<AppState | null>(null)
  useEffect(() => {
    let alive = true
    api.getState().then((st) => alive && setS(st))
    const off = api.onState((st) => setS(st))
    return () => {
      alive = false
      off()
    }
  }, [])
  return s
}

/** Current song position in ms (including the per-song nudge). */
export function songTime(s: AppState | null): number {
  if (!s) return 0
  const p = s.playback
  const t = p.positionMs + (p.playing ? Date.now() - p.at : 0) + s.offsetMs
  return Math.max(0, t)
}
