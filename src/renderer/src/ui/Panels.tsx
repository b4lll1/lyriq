import { useEffect, useState, type ReactElement } from 'react'
import { Check, Copy, ExternalLink, RotateCcw } from 'lucide-react'
import type { AppState, Placement } from '@shared/types'
import { DEFAULT_COLORS, SPOTIFY_REDIRECT_URI } from '@shared/types'
import { api } from '@/api'
import { FONTS } from '@/engine/theme'
import { CheckMark, Row, Seg, Switch } from './controls'

type P = { s: AppState }

export function SizePanel({ s }: P): ReactElement {
  const st = s.settings
  return (
    <>
      <h3>Size</h3>
      <p className="sub">Scale the lyrics up or down. The preview updates live.</p>
      <div className="group" style={{ padding: '16px 14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 12 }}>
          <span>Lyric size</span>
          <b style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(st.size * 100)}%</b>
        </div>
        <input className="slider" type="range" min={50} max={200} step={1} value={Math.round(st.size * 100)} onChange={(e) => api.setSettings({ size: +e.target.value / 100 })} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--faint)', marginTop: 8 }}>
          <span>50%</span>
          <span>200%</span>
        </div>
      </div>
      <div className="label-cap">Position on screen</div>
      <Seg<Placement>
        value={st.placement}
        onChange={(v) => api.setSettings({ placement: v })}
        options={[
          { v: 'upper', label: 'Top' },
          { v: 'center', label: 'Centre' },
          { v: 'lower', label: 'Bottom' }
        ]}
      />
      <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn" onClick={() => api.setSettings({ size: 1, placement: 'center' })}>
          <RotateCcw size={13} /> Reset
        </button>
      </div>
    </>
  )
}

export function FontPanel({ s }: P): ReactElement {
  return (
    <>
      <h3>Font</h3>
      <p className="sub">Seven typefaces, bundled with the app.</p>
      {FONTS.map((f) => (
        <button key={f.key} className={`font-opt ${s.settings.font === f.key ? 'on' : ''}`} onClick={() => api.setSettings({ font: f.key })}>
          <span className="aa" style={{ fontFamily: f.family, fontWeight: 600 }}>
            Aa
          </span>
          <span style={{ flex: 1 }}>
            <div style={{ fontFamily: f.family, fontSize: 16, fontWeight: 600 }}>{f.name}</div>
            <div style={{ fontSize: 12, color: 'var(--faint)' }}>{f.hint}</div>
          </span>
          {s.settings.font === f.key && <Check size={16} />}
        </button>
      ))}
      <p className="sub" style={{ marginTop: 10, marginBottom: 0 }}>
        Codestyle always uses a monospace face; Native Design uses the system font.
      </p>
    </>
  )
}

export function ScreenPanel({ s }: P): ReactElement {
  const st = s.settings
  const [login, setLogin] = useState(false)
  useEffect(() => {
    api.getLoginItem().then(setLogin)
  }, [])
  const isOn = (id: number, primary: boolean): boolean => {
    const v = st.displays[String(id)]
    return v === undefined ? primary : v
  }
  return (
    <>
      <h3>Screen</h3>
      <p className="sub">Lyrics float over your desktop in a click-through layer — you can keep working underneath.</p>
      <div className="group">
        <Row title="Show lyrics" hint="Nothing is drawn while music is paused.">
          <Switch on={st.showLyrics} onChange={(v) => api.setSettings({ showLyrics: v })} />
        </Row>
        <Row title="Keep screen awake" hint="While music is playing.">
          <Switch on={st.keepAwake} onChange={(v) => api.setSettings({ keepAwake: v })} />
        </Row>
        <Row title="Hide while Lyriq is in front" hint="The preview already shows them here.">
          <Switch on={st.hideWhenAppFocused} onChange={(v) => api.setSettings({ hideWhenAppFocused: v })} />
        </Row>
        <Row title="Open at startup" hint="Starts quietly in the tray.">
          <Switch
            on={login}
            onChange={(v) => {
              setLogin(v)
              api.setLoginItem(v)
            }}
          />
        </Row>
      </div>
      <div className="label-cap">Displays</div>
      <div className="group">
        {s.displays.map((d) => (
          <Row key={d.id} title={d.label} hint={`${d.width} × ${d.height}${d.primary ? ' · primary' : ''}`}>
            <Switch on={isOn(d.id, d.primary)} onChange={(v) => api.setSettings({ displays: { ...st.displays, [String(d.id)]: v } })} />
          </Row>
        ))}
      </div>
    </>
  )
}

function Well({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }): ReactElement {
  return (
    <Row title={label} hint={value.toUpperCase()}>
      <span className="well" style={{ background: value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      </span>
    </Row>
  )
}

export function AestheticsPanel({ s }: P): ReactElement {
  const st = s.settings
  const set = (k: keyof typeof st.colors) => (v: string) => api.setSettings({ colors: { ...st.colors, [k]: v } })
  return (
    <>
      <h3>Aesthetics</h3>
      <p className="sub">Let the album cover pick the colours, or choose your own.</p>
      <div className="group">
        <Row title="Match the album cover" hint={s.albumPalette ? 'Using colours from the current cover' : 'Needs Spotify connected for cover art'}>
          {s.albumPalette && (
            <span style={{ display: 'flex', gap: 4 }}>
              {[s.albumPalette.highlight, s.albumPalette.secondary].map((c) => (
                <i key={c} style={{ width: 14, height: 14, borderRadius: 4, background: c, display: 'block' }} />
              ))}
            </span>
          )}
          <Switch on={st.matchAlbum} onChange={(v) => api.setSettings({ matchAlbum: v })} />
        </Row>
      </div>
      <div className="label-cap">Custom colours {st.matchAlbum && s.albumPalette ? '(used when no cover)' : ''}</div>
      <div className="group">
        <Well label="Lyric text" value={st.colors.text} onChange={set('text')} />
        <Well label="Highlight" value={st.colors.highlight} onChange={set('highlight')} />
        <Well label="Secondary text" value={st.colors.secondary} onChange={set('secondary')} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--faint)' }}>Native Design keeps its own colours.</span>
        <button className="btn" onClick={() => api.setSettings({ colors: DEFAULT_COLORS })}>
          <RotateCcw size={13} /> Reset colours
        </button>
      </div>
    </>
  )
}

export function PlayerPanel({ s }: P): ReactElement {
  const st = s.settings
  const sp = s.status.spotify
  const [clientId, setClientId] = useState(st.spotifyClientId)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | undefined>()
  const [copied, setCopied] = useState(false)
  const track = s.playback.track

  const connect = async (): Promise<void> => {
    if (clientId.trim() !== st.spotifyClientId) api.setSettings({ spotifyClientId: clientId.trim() })
    setBusy(true)
    setErr(undefined)
    // allow the settings write to land first
    await new Promise((r) => setTimeout(r, 120))
    const res = await api.connectSpotify()
    setBusy(false)
    if (!res.ok) setErr(res.error)
  }

  const lyricsRow = (): ReactElement => {
    const ls = s.status.lyricsState
    const timing = s.status.lyricsTiming
    const label =
      ls === 'found'
        ? timing === 'word'
          ? 'Lyrics found — timed word by word'
          : 'Lyrics found — timed by line (words estimated)'
        : ls === 'searching'
          ? 'Looking for lyrics…'
          : ls === 'missing'
            ? 'No synced lyrics for this song'
            : ls === 'error'
              ? 'Couldn’t reach the lyrics service'
              : 'Lyrics found'
    return (
      <div className="row">
        <CheckMark state={ls === 'found' ? 'ok' : ls === 'searching' ? 'wait' : 'bad'} />
        <div className="grow">
          {label}
          {s.status.lyricsSource && ls === 'found' && <div className="hint">Source: {s.status.lyricsSource}</div>}
        </div>
      </div>
    )
  }

  return (
    <>
      <h3>Players</h3>
      <p className="sub">Lyriq follows what you play and lights each word as it’s sung.</p>

      <div className="label-cap" style={{ marginTop: 4 }}>
        Spotify account
      </div>
      {!sp.connected ? (
        <div className="group" style={{ padding: 14 }}>
          <ol className="steps">
            <li>
              Open the Spotify developer dashboard and create an app (Web API).
              <div style={{ marginTop: 8 }}>
                <button className="btn" onClick={() => api.openExternal('https://developer.spotify.com/dashboard')}>
                  <ExternalLink size={13} /> Open dashboard
                </button>
              </div>
            </li>
            <li>
              Add this Redirect URI to the app:
              <div className="code-box" style={{ marginTop: 8 }}>
                <span style={{ flex: 1 }}>{SPOTIFY_REDIRECT_URI}</span>
                <button
                  className="btn"
                  style={{ height: 26, padding: '0 8px' }}
                  onClick={() => {
                    navigator.clipboard.writeText(SPOTIFY_REDIRECT_URI)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1400)
                  }}
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </li>
            <li>
              Paste the app’s Client ID:
              <input className="text-input" style={{ marginTop: 8 }} placeholder="e.g. 3f1c…" value={clientId} onChange={(e) => setClientId(e.target.value)} spellCheck={false} />
            </li>
          </ol>
          <button className="btn green" style={{ width: '100%', justifyContent: 'center', height: 38 }} disabled={!clientId.trim() || busy} onClick={connect}>
            {busy ? 'Waiting for browser…' : 'Connect Spotify'}
          </button>
          {(err || sp.error) && <div className="err">{err || sp.error}</div>}
        </div>
      ) : (
        <div className="group">
          <div className="row">
            <CheckMark state="ok" />
            <div className="grow">Connected{sp.user ? ` as ${sp.user}` : ''}</div>
            <button className="btn" onClick={() => api.disconnectSpotify()}>
              Disconnect
            </button>
          </div>
          <div className="row">
            <CheckMark state={sp.running ? 'ok' : 'bad'} />
            <div className="grow">{sp.running ? 'Spotify is playing' : 'Nothing playing on Spotify'}</div>
          </div>
          {sp.error && <div className="err" style={{ paddingBottom: 10 }}>{sp.error}</div>}
        </div>
      )}

      {s.status.system.available && (
        <>
          <div className="label-cap">Windows media controls</div>
          <div className="group">
            <div className="row">
              <CheckMark state={s.status.system.running ? 'ok' : 'bad'} />
              <div className="grow">
                {s.status.system.running ? `Following ${s.status.system.app ?? 'media'}` : 'No media session found'}
                <div className="hint">Backup source — works with Apple Music, browsers and more.</div>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="label-cap">Now</div>
      <div className="group">
        <div className="row">
          <CheckMark state={track ? 'ok' : 'bad'} />
          <div className="grow" style={{ overflow: 'hidden' }}>
            {track ? (
              <>
                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
                <div className="hint">
                  {track.artist} · via {s.playback.source === 'spotify' ? 'Spotify' : s.playback.app ?? 'system'}
                </div>
              </>
            ) : (
              'Nothing playing'
            )}
          </div>
        </div>
        {track && lyricsRow()}
      </div>

      {track && (
        <>
          <div className="label-cap">Lyrics timing</div>
          <div className="group" style={{ padding: '12px 14px' }}>
            <div className="nudge">
              <button className="btn" onClick={() => api.nudge(-500)}>−0.5s</button>
              <button className="btn" onClick={() => api.nudge(-100)}>−0.1</button>
              <span className="val">
                {s.offsetMs > 0 ? '+' : ''}
                {(s.offsetMs / 1000).toFixed(1)}s
              </span>
              <button className="btn" onClick={() => api.nudge(100)}>+0.1</button>
              <button className="btn" onClick={() => api.nudge(500)}>+0.5s</button>
            </div>
            <div className="hint" style={{ fontSize: 12, color: 'var(--faint)', marginTop: 10, display: 'flex', justifyContent: 'space-between' }}>
              <span>Early or late? Shift it. Resets on the next song.</span>
              {s.offsetMs !== 0 && (
                <button style={{ textDecoration: 'underline' }} onClick={() => api.resetOffset()}>
                  Reset
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  )
}
