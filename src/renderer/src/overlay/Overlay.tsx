import { useEffect, type ReactElement } from 'react'
import { songTime, useAppState } from '@/api'
import { Stage } from '@/engine/Stage'
import { themeFor } from '@/engine/theme'

/** Full-screen, click-through, transparent lyrics layer (one per display). */
export function Overlay(): ReactElement | null {
  const s = useAppState()
  useEffect(() => {
    document.documentElement.classList.add('overlay')
  }, [])
  if (!s) return null
  const st = s.settings
  const hidden = !st.showLyrics || !s.lyrics || !s.playback.playing || (st.hideWhenAppFocused && s.appFocused)
  const base = themeFor(s, st.style)
  const theme = { ...base, scale: base.scale * 1.2 } // overlays read from further away
  const top = st.placement === 'lower' ? '50%' : st.placement === 'upper' ? '5%' : '27%'
  return (
    <div style={{ position: 'fixed', inset: 0, opacity: hidden ? 0 : 1, transition: 'opacity 450ms ease' }}>
      <div style={{ position: 'absolute', left: '12%', right: '12%', top, height: '46%' }}>
        <Stage styleId={st.style} lyrics={s.lyrics} time={() => songTime(s)} playing={s.playback.playing} theme={theme} overlay active={!hidden} />
      </div>
    </div>
  )
}
