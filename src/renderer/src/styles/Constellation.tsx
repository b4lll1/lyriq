import { useId, useMemo, type ReactElement } from 'react'
import type { LyricLine } from '@shared/types'
import { clamp, easeOutBack, easeOutCubic, hash, lerp, rng, withAlpha } from '@/engine/frame'
import { type StyleProps, unit } from './types'

/** Constellation — each line is traced across the sky, star by star. */

function starPath(x: number, y: number, r: number, inner = 0.22): string {
  // 4-point sparkle
  let d = ''
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * inner
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(2)},${(y + Math.sin(a) * rr).toFixed(2)}`
  }
  return d + 'Z'
}

function layout(line: LyricLine, w: number, h: number, U: number): [number, number][] {
  const r = rng(hash(line.text) ^ 0xc0ffee)
  const n = line.words.length
  const span = Math.min(w * 0.72, U * 78)
  const x0 = w / 2 - span / 2
  const amp = Math.min(h * 0.24, U * 15)
  const pts: [number, number][] = []
  let y = h / 2 + (r() - 0.5) * amp
  for (let j = 0; j < n; j++) {
    const x = x0 + (n === 1 ? span / 2 : (j / (n - 1)) * span) + (r() - 0.5) * (span / Math.max(2, n)) * 0.35
    y = clamp(y + (r() - 0.5) * amp * 1.1, h / 2 - amp, h / 2 + amp)
    pts.push([x, y])
  }
  return pts
}

export function Constellation({ frame, theme, w, h, overlay, mini }: StyleProps): ReactElement | null {
  const gid = 'csg' + useId().replace(/:/g, '')
  const U = unit(w, h, theme.scale)
  const field = useMemo(() => {
    const r = rng(77)
    const count = overlay ? 26 : mini ? 30 : 70
    return Array.from({ length: count }, () => ({ x: r(), y: r(), s: 0.3 + r() * 0.9, p: r() * Math.PI * 2, sp: 0.6 + r() * 1.6 }))
  }, [overlay, mini])

  const { line, prevLine, t, vis } = frame
  if (!line) return null

  const renderLine = (ln: LyricLine, exiting: number): ReactElement => {
    const pts = layout(ln, w, h, U)
    const out: ReactElement[] = []
    ln.words.forEach((wd, j) => {
      const appear = exiting ? 1 : clamp((t - wd.start + 60) / 380)
      if (appear <= 0) return
      const [x, y] = pts[j]
      // connecting segment from the previous star
      if (j > 0) {
        const [px, py] = pts[j - 1]
        const k = easeOutCubic(appear)
        out.push(
          <line key={`l${j}`} x1={px} y1={py} x2={lerp(px, x, k)} y2={lerp(py, y, k)} stroke={withAlpha(theme.text, 0.38)} strokeWidth={Math.max(0.7, U * 0.12)} strokeLinecap="round" />
        )
      }
      const active = !exiting && j === frame.wi
      const past = exiting || j < frame.wi
      const pop = easeOutBack(appear, 2.2)
      const twinkle = 0.85 + Math.sin(t / 300 + j * 2.1) * 0.15
      const rStar = (active ? U * 1.9 : U * 0.95) * pop * (active ? 1 : twinkle)
      const rot = active ? ((t - wd.start) / 20) % 360 : 0
      out.push(
        <g key={`s${j}`}>
          {active && <circle cx={x} cy={y} r={U * 3.2} fill={withAlpha(theme.highlight, 0.32)} filter={`url(#${gid})`} />}
          <circle cx={x} cy={y} r={rStar * 0.42} fill={withAlpha(active ? theme.highlight : theme.text, active ? 0.55 : 0.35)} filter={`url(#${gid})`} />
          <path d={starPath(x, y, rStar)} fill={active ? '#fff' : withAlpha(theme.text, past ? 0.75 : 0.9)} transform={`rotate(${rot} ${x} ${y})`} />
        </g>
      )
      // label
      const above = j % 2 === 0 ? y < h / 2 + U * 2 : y < h / 2 - U * 4
      const size = active ? U * 2.9 : U * 1.8
      out.push(
        <text
          key={`t${j}`}
          x={x}
          y={above ? y - U * 3.1 : y + U * 3.1 + size * 0.75}
          textAnchor="middle"
          fontSize={size}
          fontWeight={active ? 650 : 480}
          opacity={easeOutCubic(appear)}
          fill={active ? theme.highlight : withAlpha(theme.text, past ? 0.55 : 0.8)}
          style={{ fontFamily: theme.font, letterSpacing: '0.01em', paintOrder: 'stroke' }}
          stroke={overlay ? 'rgba(0,0,0,0.4)' : 'transparent'}
          strokeWidth={overlay ? U * 0.4 : 0}
        >
          {wd.text}
        </text>
      )
    })
    return (
      <g key={ln.start} opacity={exiting ? 1 - exiting : 1} transform={exiting ? `translate(0, ${-easeOutCubic(exiting) * U * 6})` : undefined}>
        {out}
      </g>
    )
  }

  const exitK = prevLine ? clamp((t - line.start) / 600) : 1
  return (
    <svg width={w} height={h} style={{ position: 'absolute', inset: 0, opacity: vis, overflow: 'visible' }}>
      <defs>
        <filter id={gid} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation={U * 0.9} />
        </filter>
        <radialGradient id={gid + 'f'} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={gid + 'm'}>
          <rect x={0} y={0} width={w} height={h} fill={`url(#${gid}f)`} />
        </mask>
      </defs>
      <g mask={`url(#${gid}m)`}>
        {field.map((s, i) => (
          <circle key={i} cx={s.x * w} cy={s.y * h} r={Math.max(0.5, U * 0.16 * s.s)} fill={theme.text} opacity={0.18 + 0.5 * (0.5 + 0.5 * Math.sin(t / 1000 * s.sp + s.p))} />
        ))}
      </g>
      {prevLine && exitK < 1 && renderLine(prevLine, Math.max(0.001, exitK))}
      {renderLine(line, 0)}
    </svg>
  )
}
