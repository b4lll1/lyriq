import { useId, type ReactElement } from 'react'
import type { LyricLine } from '@shared/types'
import { clamp, easeOutBack, easeOutCubic, hash, lerp, rng, withAlpha } from '@/engine/frame'
import { type StyleProps, unit } from './types'

/**
 * Web — each line is spun into a spider web: one radial strand per word,
 * spiral threads stitched between strands, and a spider riding the newest strand.
 */

interface WebGeo {
  angles: number[]
  rings: number[] // fractions of R
}

function geo(line: LyricLine): WebGeo {
  const r = rng(hash(line.text) ^ 0x51ab)
  const n = Math.max(3, line.words.length)
  const base = -Math.PI / 2 + (r() - 0.5) * 0.6
  const angles = Array.from({ length: line.words.length }, (_, j) => base + (j / n) * Math.PI * 2 + (r() - 0.5) * (Math.PI / n) * 0.55)
  const rings = [0.28, 0.44, 0.6, 0.76, 0.92].map((f) => f + (r() - 0.5) * 0.04)
  return { angles, rings }
}

function Spider({ x, y, size, angle, t, color }: { x: number; y: number; size: number; angle: number; t: number; color: string }): ReactElement {
  const legs = []
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 4; i++) {
      const wig = Math.sin(t / 90 + i * 1.7 + (side > 0 ? 1 : 0)) * 0.12
      const a = (side * (0.55 + i * 0.38) + wig) * 1
      const knee: [number, number] = [Math.cos(a) * size * 0.9 * side, Math.sin(a - Math.PI / 2 + (i - 1.5) * 0.45) * size * 0.85]
      const foot: [number, number] = [knee[0] * 1.7 + side * size * 0.15, knee[1] * 1.55 + size * 0.25]
      legs.push(
        <path key={`${side}${i}`} d={`M0,0 Q${knee[0]},${knee[1] - size * 0.5} ${foot[0]},${foot[1]}`} fill="none" stroke={color} strokeWidth={size * 0.12} strokeLinecap="round" />
      )
    }
  }
  return (
    <g transform={`translate(${x},${y}) rotate(${(angle * 180) / Math.PI + 90})`}>
      {legs}
      <ellipse cx={0} cy={size * 0.55} rx={size * 0.48} ry={size * 0.62} fill={color} />
      <circle cx={0} cy={-size * 0.18} r={size * 0.3} fill={color} />
      <circle cx={-size * 0.1} cy={-size * 0.3} r={size * 0.06} fill="#000" opacity={0.7} />
      <circle cx={size * 0.1} cy={-size * 0.3} r={size * 0.06} fill="#000" opacity={0.7} />
    </g>
  )
}

export function Web({ frame, theme, w, h, overlay }: StyleProps): ReactElement | null {
  const gid = 'wbg' + useId().replace(/:/g, '')
  const { line, prevLine, t, vis } = frame
  if (!line) return null
  const U = unit(w, h, theme.scale)
  const cx = w / 2
  const cy = h / 2
  const R = Math.min(h * 0.36, w * 0.24, U * 22) * Math.min(1.25, theme.scale ** 0.5)

  const renderWeb = (ln: LyricLine, exiting: number): ReactElement => {
    const g = geo(ln)
    const n = ln.words.length
    const thread = withAlpha(theme.text, 0.55)
    const sw = Math.max(0.7, U * 0.12)
    const strandP = ln.words.map((wd) => (exiting ? 1 : easeOutCubic((t - wd.start + 40) / 300)))
    const elems: ReactElement[] = []

    // radial strands
    g.angles.forEach((a, j) => {
      const p = strandP[j]
      if (p <= 0) return
      const ex = cx + Math.cos(a) * R * p
      const ey = cy + Math.sin(a) * R * p
      elems.push(<line key={`s${j}`} x1={cx} y1={cy} x2={ex} y2={ey} stroke={thread} strokeWidth={sw} strokeLinecap="round" />)
    })

    // spiral threads between consecutive strands (sagging toward the hub)
    const closeK = exiting ? 1 : n >= 3 ? clamp((t - ln.words[n - 1].start - 250) / 500) : 0
    const ringPath = (ri: number): string => {
      const rf = g.rings[ri]
      const r = R * rf
      let d = ''
      const seg = (a1: number, a2: number, k: number): void => {
        if (k <= 0) return
        const x1 = cx + Math.cos(a1) * r
        const y1 = cy + Math.sin(a1) * r
        const x2 = cx + Math.cos(a2) * r
        const y2 = cy + Math.sin(a2) * r
        const amid = (a1 + a2) / 2
        const qx = cx + Math.cos(amid) * r * 0.84
        const qy = cy + Math.sin(amid) * r * 0.84
        // partial quadratic via de Casteljau split at k
        const ax = lerp(x1, qx, k)
        const ay = lerp(y1, qy, k)
        const bx = lerp(qx, x2, k)
        const by = lerp(qy, y2, k)
        const ex = lerp(ax, bx, k)
        const ey = lerp(ay, by, k)
        d += `M${x1.toFixed(1)},${y1.toFixed(1)} Q${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)} `
      }
      for (let j = 1; j < n; j++) {
        // a ring segment is stitched as the newer strand passes its radius
        const k = clamp((strandP[j] - rf) / 0.22)
        seg(g.angles[j - 1], g.angles[j], k)
      }
      if (n >= 3) seg(g.angles[n - 1], g.angles[0] + Math.PI * 2, clamp(closeK * 1.4 - ri * 0.1))
      return d
    }
    g.rings.forEach((_, ri) => {
      const d = ringPath(ri)
      if (d) elems.push(<path key={`r${ri}`} d={d} fill="none" stroke={withAlpha(theme.text, 0.32)} strokeWidth={sw * 0.8} />)
    })

    // word labels at the strand tips
    ln.words.forEach((wd, j) => {
      const p = strandP[j]
      if (p <= 0) return
      const a = g.angles[j]
      const active = !exiting && j === frame.wi
      const past = exiting || j < frame.wi
      const size = active ? U * 3 : U * 2
      const pop = active ? easeOutBack((t - wd.start) / 320) : 1
      const dist = R + U * 2.6 + (active ? U * 0.8 : 0)
      const lx = cx + Math.cos(a) * dist
      const ly = cy + Math.sin(a) * dist
      const cos = Math.cos(a)
      const anchor = cos > 0.35 ? 'start' : cos < -0.35 ? 'end' : 'middle'
      const dy = Math.sin(a) > 0.5 ? size * 0.8 : Math.sin(a) < -0.5 ? 0 : size * 0.35
      elems.push(
        <g key={`w${j}`} opacity={p} transform={`translate(${lx},${ly + dy}) scale(${pop}) translate(${-lx},${-(ly + dy)})`}>
          {active && <circle cx={cx + Math.cos(a) * R} cy={cy + Math.sin(a) * R} r={U * 1.4} fill={withAlpha(theme.highlight, 0.35)} filter={`url(#${gid})`} />}
          <text
            x={lx}
            y={ly + dy}
            textAnchor={anchor}
            fontSize={size}
            fontWeight={active ? 680 : 520}
            fill={active ? theme.highlight : withAlpha(theme.text, past ? 0.62 : 0.8)}
            style={{ fontFamily: theme.font, letterSpacing: '-0.01em', paintOrder: 'stroke' }}
            stroke={overlay ? 'rgba(0,0,0,0.4)' : 'transparent'}
            strokeWidth={overlay ? U * 0.4 : 0}
          >
            {wd.text}
          </text>
        </g>
      )
    })

    // spider rides the newest strand outward
    if (!exiting && frame.wi >= 0) {
      const wd = ln.words[frame.wi]
      const k = easeOutCubic((t - wd.start) / Math.max(250, (wd.end - wd.start) * 0.9))
      const a = g.angles[frame.wi]
      const prevA = frame.wi > 0 ? g.angles[frame.wi - 1] : a
      const hop = clamp((t - wd.start) / 200)
      const ang = lerp(prevA, a, easeOutCubic(hop))
      const rr = lerp(R * 0.18, R * 0.97, k)
      const sx = cx + Math.cos(ang) * rr
      const sy = cy + Math.sin(ang) * rr
      elems.push(<line key="silk" x1={cx} y1={cy} x2={sx} y2={sy} stroke={withAlpha(theme.highlight, 0.7)} strokeWidth={sw * 1.4} />)
      elems.push(<Spider key="spider" x={sx} y={sy} size={U * 1.6} angle={ang} t={t} color={theme.text} />)
    }

    // hub
    elems.push(<circle key="hub" cx={cx} cy={cy} r={U * 0.45} fill={withAlpha(theme.text, 0.7)} />)

    const s = exiting ? 1 - easeOutCubic(exiting) * 0.35 : easeOutCubic((t - ln.start + 200) / 400) * 0.08 + 0.92
    return (
      <g key={ln.start} opacity={exiting ? 1 - exiting : 1} transform={`translate(${cx},${cy}) scale(${s}) rotate(${exiting ? exiting * -20 : 0}) translate(${-cx},${-cy})`}>
        {elems}
      </g>
    )
  }

  const exitK = prevLine ? clamp((t - line.start) / 500) : 1
  return (
    <svg width={w} height={h} style={{ position: 'absolute', inset: 0, opacity: vis, overflow: 'visible' }}>
      <defs>
        <filter id={gid} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={U * 0.8} />
        </filter>
      </defs>
      {prevLine && exitK < 1 && renderWeb(prevLine, Math.max(0.001, exitK))}
      {renderWeb(line, 0)}
    </svg>
  )
}
