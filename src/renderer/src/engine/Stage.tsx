import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react'
import type { Lyrics } from '@shared/types'
import { computeFrame } from './frame'
import { useFrameTime } from './clock'
import type { Theme } from './theme'
import { RENDERERS } from '@/styles/registry'

interface Props {
  styleId: string
  lyrics: Lyrics | null
  time: () => number
  playing?: boolean
  theme: Theme
  overlay?: boolean
  mini?: boolean
  fps?: number
  active?: boolean
  style?: CSSProperties
}

/** Measures itself and renders the chosen lyric style for the current moment. */
export function Stage({ styleId, lyrics, time, playing = true, theme, overlay, mini, fps = 0, active = true, style }: Props): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useFrameTime(active, fps)
  const Renderer = RENDERERS[styleId] ?? RENDERERS.fisheye
  const frame = computeFrame(lyrics, time(), playing)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: overlay ? 'visible' : 'hidden', pointerEvents: 'none', ...style }}>
      {size.w > 0 && <Renderer frame={frame} theme={theme} w={size.w} h={size.h} mini={mini} overlay={overlay} />}
    </div>
  )
}
