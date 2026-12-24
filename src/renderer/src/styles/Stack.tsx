import type { CSSProperties, ReactElement } from 'react'
import { clamp, easeInOutCubic, mixHex, withAlpha } from '@/engine/frame'
import { iconFor } from '@/engine/icons'
import { type StyleProps, textShadow, unit } from './types'

/**
 * Fisheye / Visual family. All words of the song sit on one continuous strip;
 * the strip glides one word per sung word. Fisheye bends the strip through a
 * lens (big centre, squashed edges); Visual is a calm linear stack with icons.
 */

type Mode = 'fisheye' | 'visual'

export function makeStack(mode: Mode, icons: boolean) {
  return function Stack({ frame, theme, w, h, overlay }: StyleProps): ReactElement | null {
    const { flat, gi, t, li, lines } = frame
    if (gi < 0 || !flat.length) return null
    const U = unit(w, h, theme.scale)
    const fs = mode === 'fisheye' ? U * 5.4 : U * 4.2

    const cur = flat[gi]
    const glide = mode === 'fisheye' ? 240 : 300
    const p = gi - 1 + easeInOutCubic((t - cur.start) / glide)

    const from = Math.max(0, Math.floor(p) - 3)
    const to = Math.min(flat.length - 1, Math.ceil(p) + 4)
    const els: ReactElement[] = []

    for (let i = from; i <= to; i++) {
      const word = flat[i]
      const d = i - p
      const ad = Math.abs(d)

      // hide words from lines that are far away in time
      let gate = 1
      if (word.li > li) {
        const nl = lines[word.li]
        gate = clamp(1 - (nl.start - t - 1200) / 600)
      } else if (word.li < li) {
        const pl = lines[word.li]
        gate = clamp(1 - (t - pl.end - 2200) / 600)
      }
      if (Math.abs(word.li - li) > 1) gate = 0

      let y: number, sc: number, sy: number, op: number, blur: number
      if (mode === 'fisheye') {
        sc = 0.4 + 0.8 * Math.exp(-d * d * 1.7)
        y = Math.sign(d) * fs * 2.7 * (1 - Math.exp(-ad * 1.15))
        sy = sc * (1 - 0.2 * clamp(ad))
        op = ad < 0.5 ? 1 : clamp(1.25 - ad * 0.55)
        blur = ad > 1.15 ? (ad - 1.15) * U * 0.35 : 0
      } else {
        sc = 0.74 + 0.4 * Math.exp(-d * d * 2.4)
        y = d * fs * 1.32
        sy = sc
        op = ad < 0.5 ? 1 : clamp(1.18 - ad * 0.36)
        blur = ad > 1.8 ? (ad - 1.8) * U * 0.25 : 0
      }
      op *= gate * frame.vis
      if (op <= 0.01) continue

      const centre = clamp(1 - ad * 1.6)
      const base = d < 0 ? theme.text : theme.secondary
      const color = mixHex(base, theme.highlight, centre)
      const Icon = icons ? iconFor(word.text) : null
      const glow = centre > 0.3 ? `0 0 ${U * 3}px ${withAlpha(theme.highlight, 0.35 * centre)}` : undefined
      const shadow = [glow, textShadow(overlay)].filter(Boolean).join(', ') || undefined

      const style: CSSProperties = {
        position: 'absolute',
        left: '50%',
        top: '50%',
        transform: `translate(-50%, -50%) translateY(${y}px) scale(${sc}, ${sy})`,
        opacity: op,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        color,
        fontSize: fs,
        fontWeight: mode === 'fisheye' ? 720 : 650,
        letterSpacing: '-0.025em',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        gap: fs * 0.22,
        textShadow: shadow,
        willChange: 'transform, opacity'
      }
      els.push(
        <div key={i} style={style}>
          {Icon && (
            <Icon
              size={fs * 0.78}
              strokeWidth={2.3}
              style={{ flex: 'none', filter: overlay ? 'drop-shadow(0 2px 8px rgba(0,0,0,.5))' : undefined }}
              fill={centre > 0.5 ? withAlpha(theme.highlight, 0.25) : 'none'}
            />
          )}
          <span>{word.text}</span>
        </div>
      )
    }
    return <div style={{ position: 'absolute', inset: 0, fontFamily: theme.font }}>{els}</div>
  }
}

export const Fisheye = makeStack('fisheye', false)
export const FisheyeVisual = makeStack('fisheye', true)
export const Visual = makeStack('visual', true)
