import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { Check, ChevronLeft, ChevronRight, Expand, Eye, EyeOff, Minus, MonitorSpeaker, Music2, Pin, RefreshCw, Square, X, Copy as Restore } from 'lucide-react'
import type { AppState } from '@shared/types'
import { STYLE_LIST, type StyleMeta } from '@shared/styles'
import { api, songTime, useAppState } from '@/api'
import { Stage } from '@/engine/Stage'
import { themeFor } from '@/engine/theme'
import { DEMO_LENGTH, DEMO_LYRICS } from '@/engine/demo'
import { AestheticsPanel, FontPanel, PlayerPanel, ScreenPanel, SizePanel } from './Panels'

type PanelKey = 'size' | 'font' | 'screen' | 'aesthetics' | 'player' | null

const demoStart = performance.now()
const demoTime = (): number => (performance.now() - demoStart) % DEMO_LENGTH
// give each card a different point in the demo so the grid feels alive
const cardTime = (i: number) => (): number => (performance.now() - demoStart + i * 3700) % DEMO_LENGTH

export function MainWindow(): ReactElement {
  const s = useAppState()
  const [focus, setFocus] = useState<string | null>(null)
  const [panel, setPanel] = useState<PanelKey>(null)
  const [maximized, setMaximized] = useState(false)
  useEffect(() => api.onMaximized(setMaximized), [])

  const focusId = focus ?? s?.settings.style ?? 'fisheye'
  const idx = Math.max(0, STYLE_LIST.findIndex((x) => x.id === focusId))
  const meta = STYLE_LIST[idx]

  const go = useCallback(
    (d: number) => {
      const n = STYLE_LIST.length
      setFocus(STYLE_LIST[(idx + d + n) % n].id)
    },
    [idx]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape') setPanel(null)
      if (e.key === 'Enter' && s) api.setSettings({ style: focusId })
      if (e.key.toLowerCase() === 'f') api.openStage()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, focusId, s])

  if (!s) return <div className="app" />

  const toggle = (p: PanelKey): void => setPanel((cur) => (cur === p ? null : p))

  return (
    <div className="app">
      <TitleBar s={s} panel={panel} toggle={toggle} maximized={maximized} />
      {panel && <div className="scrim" onMouseDown={() => setPanel(null)} />}
      {panel && (
        <div className="popover" style={panel === 'player' ? { right: 150 } : { left: '50%', marginLeft: -180 }}>
          {panel === 'size' && <SizePanel s={s} />}
          {panel === 'font' && <FontPanel s={s} />}
          {panel === 'screen' && <ScreenPanel s={s} />}
          {panel === 'aesthetics' && <AestheticsPanel s={s} />}
          {panel === 'player' && <PlayerPanel s={s} />}
        </div>
      )}
      <div className="scroll">
        <Hero s={s} meta={meta} idx={idx} go={go} setFocus={setFocus} openPlayer={() => setPanel('player')} />
        <section className="section">
          <h2>
            All styles <small>{STYLE_LIST.length} styles · click to preview, double-click to use</small>
          </h2>
          <div className="grid">
            {STYLE_LIST.map((m, i) => (
              <StyleCard key={m.id} s={s} meta={m} i={i} focused={m.id === focusId} onClick={() => setFocus(m.id)} onUse={() => api.setSettings({ style: m.id })} />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

function TitleBar({ s, panel, toggle, maximized }: { s: AppState; panel: PanelKey; toggle: (p: PanelKey) => void; maximized: boolean }): ReactElement {
  const sp = s.status.spotify
  const sys = s.status.system
  const spColor = sp.connected ? (sp.running ? '#30d158' : '#ffd60a') : '#8e8e93'
  const sysColor = sys.running ? '#30d158' : '#8e8e93'
  return (
    <div className="titlebar">
      <div className="wordmark">
        <i />
        Lyriq
      </div>
      <div className="nav-pill">
        <div className="pill">
          {(['size', 'font', 'screen', 'aesthetics'] as const).map((k) => (
            <button key={k} className={`pill-btn ${panel === k ? 'on' : ''}`} onClick={() => toggle(k)}>
              {k[0].toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="right-tools">
        <div className="pill">
          <button className={`icon-btn ${panel === 'player' ? 'on' : ''}`} title="Spotify" onClick={() => toggle('player')}>
            <Music2 size={17} />
            <span className="status-dot" style={{ background: spColor }} />
          </button>
          {sys.available && (
            <button className={`icon-btn ${panel === 'player' ? 'on' : ''}`} title="Windows media" onClick={() => toggle('player')}>
              <MonitorSpeaker size={17} />
              <span className="status-dot" style={{ background: sysColor }} />
            </button>
          )}
        </div>
        <div className="pill">
          <button className="icon-btn" title={s.settings.showLyrics ? 'Hide lyrics' : 'Show lyrics'} onClick={() => api.setSettings({ showLyrics: !s.settings.showLyrics })}>
            {s.settings.showLyrics ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          <button className="icon-btn" title="Search lyrics again" onClick={() => api.refreshLyrics()}>
            <RefreshCw size={16} />
          </button>
          <button className="icon-btn" title="Fullscreen lyrics (F)" onClick={() => api.openStage()}>
            <Expand size={16} />
          </button>
        </div>
      </div>
      <div className="winctl">
        <button onClick={() => api.minimize()} aria-label="Minimize">
          <Minus size={16} />
        </button>
        <button onClick={() => api.maximize()} aria-label="Maximize">
          {maximized ? <Restore size={13} /> : <Square size={13} />}
        </button>
        <button className="close" onClick={() => api.close()} aria-label="Close to tray">
          <X size={17} />
        </button>
      </div>
    </div>
  )
}

function HeroBackground({ meta }: { meta: StyleMeta }): ReactElement {
  // Cross-fade between style gradients.
  const [layers, setLayers] = useState<StyleMeta[]>([meta])
  useEffect(() => {
    setLayers((l) => (l[l.length - 1].id === meta.id ? l : [...l.slice(-1), meta]))
  }, [meta])
  return (
    <>
      {layers.map((m, i) => (
        <div key={m.id + i} className="hero-bg" style={{ opacity: i === layers.length - 1 ? 1 : 0, animation: i === layers.length - 1 ? 'none' : undefined }}>
          <Blobs g={m.gradient} />
        </div>
      ))}
    </>
  )
}

export function Blobs({ g }: { g: [string, string, string] }): ReactElement {
  return (
    <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(135deg, ${g[0]} 0%, #050507 70%)` }}>
      <div className="blob" style={{ width: '60%', height: '80%', left: '-10%', top: '-20%', background: g[0] }} />
      <div className="blob" style={{ width: '55%', height: '75%', left: '35%', top: '10%', background: g[1], animationDelay: '-7s', animationDuration: '26s' }} />
      <div className="blob" style={{ width: '50%', height: '70%', right: '-12%', top: '-15%', background: g[2], animationDelay: '-13s', animationDuration: '30s', opacity: 0.75 }} />
    </div>
  )
}

function Hero({ s, meta, idx, go, setFocus, openPlayer }: { s: AppState; meta: StyleMeta; idx: number; go: (d: number) => void; setFocus: (id: string) => void; openPlayer: () => void }): ReactElement {
  const live = !!s.lyrics && !!s.playback.track
  const theme = themeFor(s, meta.id)
  const inUse = s.settings.style === meta.id
  const pinned = s.settings.pinned.includes(meta.id)
  const stateRef = useRef(s)
  stateRef.current = s
  const time = useMemo(() => (live ? () => songTime(stateRef.current) : demoTime), [live])

  const togglePin = (): void => {
    const p = s.settings.pinned
    api.setSettings({ pinned: pinned ? p.filter((x) => x !== meta.id) : [...p, meta.id] })
  }

  return (
    <div className="hero">
      <HeroBackground meta={meta} />
      <div className="grain" />
      <div className="hero-vignette" />
      <div className="hero-stage" key={meta.id} style={{ animation: 'pop .5s ease' }}>
        <Stage styleId={meta.id} lyrics={live ? s.lyrics : DEMO_LYRICS} time={time} playing={live ? s.playback.playing : true} theme={theme} />
      </div>
      <div className="hero-fade" />
      <button className="arrow left" onClick={() => go(-1)} aria-label="Previous style">
        <ChevronLeft size={34} strokeWidth={1.4} />
      </button>
      <button className="arrow right" onClick={() => go(1)} aria-label="Next style">
        <ChevronRight size={34} strokeWidth={1.4} />
      </button>
      <div className="hero-copy">
        <div className="family">{meta.family}</div>
        <h1 className="hero-title">{meta.name}</h1>
        <p className="hero-desc">{meta.description}</p>
        <div className="hero-actions">
          <button className={`btn-primary ${inUse ? 'used' : ''}`} onClick={() => api.setSettings({ style: meta.id })}>
            {inUse ? (
              <>
                <Check size={17} strokeWidth={2.6} /> In use
              </>
            ) : (
              'Use this style'
            )}
          </button>
          <button className="btn-round" onClick={() => api.openStage()} title="Fullscreen lyrics (F)">
            <Expand size={17} />
          </button>
          <button className={`btn-round ${pinned ? 'on' : ''}`} onClick={togglePin} title={pinned ? 'Unpin from tray' : 'Pin to tray menu'}>
            <Pin size={17} fill={pinned ? '#000' : 'none'} />
          </button>
        </div>
      </div>
      <NowChip s={s} onClick={openPlayer} />
      <div className="dots">
        {STYLE_LIST.map((m, i) => (
          <button key={m.id} className={i === idx ? 'on' : ''} onClick={() => setFocus(m.id)} aria-label={m.name} />
        ))}
      </div>
    </div>
  )
}

function NowChip({ s, onClick }: { s: AppState; onClick: () => void }): ReactElement {
  const tr = s.playback.track
  const ls = s.status.lyricsState
  let status: string
  if (!tr) status = s.status.spotify.connected ? 'Press play on Spotify' : 'Connect Spotify to begin'
  else if (ls === 'searching') status = 'Finding lyrics…'
  else if (ls === 'found') status = s.status.lyricsTiming === 'word' ? 'Word-synced lyrics' : 'Line-synced · words estimated'
  else if (ls === 'missing') status = 'No synced lyrics for this one'
  else if (ls === 'error') status = 'Lyrics service unreachable'
  else status = 'Ready'
  return (
    <div className="now-chip" onClick={onClick}>
      {tr?.artUrl ? (
        <img src={tr.artUrl} alt="" />
      ) : (
        <div className="art">
          <Music2 size={18} opacity={0.7} />
        </div>
      )}
      <div style={{ minWidth: 0 }}>
        <div className="t">{tr ? tr.title : 'Previewing styles'}</div>
        <div className="a">{tr ? tr.artist : 'Demo lyrics'}</div>
        <div className="s">
          {tr && s.playback.playing && (
            <span className="eq">
              <i />
              <i />
              <i />
            </span>
          )}
          {status}
        </div>
      </div>
    </div>
  )
}

function StyleCard({ s, meta, i, focused, onClick, onUse }: { s: AppState; meta: StyleMeta; i: number; focused: boolean; onClick: () => void; onUse: () => void }): ReactElement {
  const ref = useRef<HTMLButtonElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const theme = { ...themeFor(s, meta.id), scale: 1 }
  const selected = s.settings.style === meta.id
  const time = useMemo(() => cardTime(i), [i])
  const g = meta.gradient
  return (
    <button ref={ref} className={`card ${focused ? 'focused' : ''}`} onClick={onClick} onDoubleClick={onUse}>
      <div className="card-art" style={{ background: `radial-gradient(120% 120% at 0% 0%, ${g[0]} 0%, transparent 60%), radial-gradient(100% 120% at 100% 100%, ${g[2]} 0%, transparent 55%), linear-gradient(135deg, ${g[0]}, ${g[1]} 55%, ${g[2]})` }}>
        <div className="grain" style={{ zIndex: 0 }} />
        <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
          <Stage styleId={meta.id} lyrics={DEMO_LYRICS} time={time} theme={theme} mini fps={30} active={visible} />
        </div>
        {selected && (
          <span className="badge">
            <Check size={13} strokeWidth={3} /> Selected
          </span>
        )}
        {s.settings.pinned.includes(meta.id) && (
          <span className="pin-badge">
            <Pin size={12} />
          </span>
        )}
      </div>
      <div className="card-name">{meta.name}</div>
      <div className="card-fam">{meta.family}</div>
    </button>
  )
}
