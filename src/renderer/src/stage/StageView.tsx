import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { ChevronLeft, ChevronRight, Maximize, Music2, X } from 'lucide-react'
import type { AppState, StageBg } from '@shared/types'
import { STYLE_BY_ID, STYLE_LIST } from '@shared/styles'
import { api, songTime, useAppState } from '@/api'
import { Stage } from '@/engine/Stage'
import { themeFor } from '@/engine/theme'
import { DEMO_LENGTH, DEMO_LYRICS } from '@/engine/demo'
import { mixHex } from '@/engine/frame'
import { useFrameTime } from '@/engine/clock'
import { Blobs } from '@/ui/MainWindow'

/**
 * Fullscreen lyrics: an opaque window with its own background
 * (blurred album art, the style's animated gradient, or black).
 * Keys: Esc exit · ←/→ style · B background · F fullscreen
 */

const demoStart = performance.now()
const demoTime = (): number => (performance.now() - demoStart) % DEMO_LENGTH
const BG_OPTIONS: { v: StageBg; label: string }[] = [
  { v: 'art', label: 'Album' },
  { v: 'gradient', label: 'Gradient' },
  { v: 'black', label: 'Black' }
]

function cycleStyle(current: string, d: number): void {
  const i = Math.max(0, STYLE_LIST.findIndex((x) => x.id === current))
  api.setSettings({ style: STYLE_LIST[(i + d + STYLE_LIST.length) % STYLE_LIST.length].id })
}

export function StageView(): ReactElement | null {
  const s = useAppState()
  const [idle, setIdle] = useState(false)
  const idleTimer = useRef<number>(0)

  // controls fade away when the mouse rests
  useEffect(() => {
    const wake = (): void => {
      setIdle(false)
      window.clearTimeout(idleTimer.current)
      idleTimer.current = window.setTimeout(() => setIdle(true), 2600)
    }
    wake()
    window.addEventListener('mousemove', wake)
    window.addEventListener('mousedown', wake)
    return () => {
      window.removeEventListener('mousemove', wake)
      window.removeEventListener('mousedown', wake)
      window.clearTimeout(idleTimer.current)
    }
  }, [])

  const stateRef = useRef<AppState | null>(s)
  stateRef.current = s
  const live = !!s?.lyrics && !!s?.playback.track
  const time = useMemo(() => (live ? () => songTime(stateRef.current) : demoTime), [live])

  useEffect(() => {
    if (!s) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') api.closeStage()
      else if (e.key === 'ArrowRight') cycleStyle(s.settings.style, 1)
      else if (e.key === 'ArrowLeft') cycleStyle(s.settings.style, -1)
      else if (e.key.toLowerCase() === 'f' || e.key === 'F11') {
        e.preventDefault()
        api.toggleStageFullscreen()
      } else if (e.key.toLowerCase() === 'b') {
        const i = BG_OPTIONS.findIndex((o) => o.v === s.settings.stageBg)
        api.setSettings({ stageBg: BG_OPTIONS[(i + 1) % BG_OPTIONS.length].v })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [s])

  if (!s) return null
  const st = s.settings
  const meta = STYLE_BY_ID[st.style] ?? STYLE_LIST[0]
  const theme = themeFor(s, st.style)
  const art = s.playback.track?.artUrl
  const bg: StageBg = st.stageBg === 'art' && !art ? 'gradient' : st.stageBg

  // the gradient follows the album palette when colour matching is on
  const pal = st.matchAlbum ? s.albumPalette : null
  const grad: [string, string, string] = pal
    ? [mixHex(pal.highlight, '#000000', 0.62), mixHex(pal.secondary, '#000000', 0.45), mixHex(pal.highlight, '#000000', 0.15)]
    : meta.gradient

  return (
    <div className="stage-root" style={{ cursor: idle ? 'none' : 'default' }}>
      {bg === 'art' && art && (
        <div className="stage-art">
          <img src={art} alt="" />
          <img src={art} alt="" className="b" />
        </div>
      )}
      {bg === 'gradient' && (
        <div className="hero-bg" key={grad.join()} style={{ inset: '-10%' }}>
          <Blobs g={grad} />
        </div>
      )}
      {bg !== 'black' && <div className="grain" />}
      <div className="stage-shade" style={{ opacity: bg === 'black' ? 0 : 1 }} />

      <div style={{ position: 'absolute', left: '6%', right: '6%', top: '12%', bottom: '24%' }}>
        <Stage styleId={st.style} lyrics={live ? s.lyrics : DEMO_LYRICS} time={time} playing={live ? s.playback.playing : true} theme={theme} />
      </div>

      <NowPlaying s={s} live={live} />

      <div className="stage-top" style={{ opacity: idle ? 0 : 1, pointerEvents: idle ? 'none' : 'auto' }}>
        <div className="pill">
          <button className="icon-btn" onClick={() => cycleStyle(st.style, -1)} aria-label="Previous style">
            <ChevronLeft size={18} />
          </button>
          <span style={{ minWidth: 150, textAlign: 'center', fontSize: 13.5, fontWeight: 650 }}>{meta.name}</span>
          <button className="icon-btn" onClick={() => cycleStyle(st.style, 1)} aria-label="Next style">
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="pill">
          {BG_OPTIONS.map((o) => (
            <button key={o.v} className={`pill-btn ${st.stageBg === o.v ? 'on' : ''}`} onClick={() => api.setSettings({ stageBg: o.v })}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="pill">
          <button className="icon-btn" title="Toggle fullscreen (F)" onClick={() => api.toggleStageFullscreen()}>
            <Maximize size={16} />
          </button>
          <button className="icon-btn" title="Exit (Esc)" onClick={() => api.closeStage()}>
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}

function fmt(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

function NowPlaying({ s, live }: { s: AppState; live: boolean }): ReactElement {
  useFrameTime(true, 4) // progress bar ticks a few times a second
  const tr = s.playback.track
  const dur = tr?.durationMs ?? 0
  const pos = tr ? Math.min(dur || Infinity, songTime(s) - s.offsetMs) : 0
  return (
    <div className="stage-now">
      {tr?.artUrl ? (
        <img src={tr.artUrl} alt="" />
      ) : (
        <div className="art">
          <Music2 size={22} opacity={0.7} />
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="t">{tr ? tr.title : 'Previewing styles'}</div>
        <div className="a">{tr ? tr.artist : 'Play something on Spotify and the lyrics take over'}</div>
        {tr && dur > 0 && (
          <div className="bar-row">
            <span>{fmt(pos)}</span>
            <div className="bar">
              <i style={{ width: `${Math.min(100, (pos / dur) * 100)}%` }} />
            </div>
            <span>{fmt(dur)}</span>
          </div>
        )}
        {tr && !live && (
          <div className="a" style={{ marginTop: 6 }}>
            {s.status.lyricsState === 'searching' ? 'Finding lyrics…' : 'No synced lyrics for this song — showing a preview'}
          </div>
        )}
      </div>
    </div>
  )
}
