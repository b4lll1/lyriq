import { useId, type ReactElement } from 'react'
import type { LyricLine } from '@shared/types'
import { clamp, easeInOutCubic, easeOutCubic, hash, lerp, rng, withAlpha } from '@/engine/frame'
import { iconFor } from '@/engine/icons'
import { type StyleProps, unit } from './types'

/** Branches — a line draws itself across the stage; each word lights a node on it. */

interface Scene {
  trunk: [number, number][] // sampled points
  nodes: { f: number; at: [number, number]; ctrl: [number, number]; node: [number, number]; up: boolean }[]
}

const N = 180

function buildScene(line: LyricLine, w: number, h: number, U: number): Scene {
  const r = rng(hash(line.text) ^ 0x9e37)
  const span = Math.min(w * 0.82, U * 92)
  const x0 = w / 2 - span / 2
  const cy = h * 0.56
  const A = Math.min(h * 0.07, U * 5)
  const f1 = 0.8 + r() * 0.6
  const f2 = 1.8 + r() * 0.8
  const p1 = r() * Math.PI * 2
  const p2 = r() * Math.PI * 2
  const trunk: [number, number][] = []
  for (let i = 0; i <= N; i++) {
    const x = i / N
    const y = A * (0.65 * Math.sin(Math.PI * 2 * x * f1 + p1) + 0.35 * Math.sin(Math.PI * 2 * x * f2 + p2))
    trunk.push([x0 + x * span, cy + y])
  }
  const n = line.words.length
  let up = r() < 0.5
  const nodes = line.words.map((_, j) => {
    const f = 0.05 + 0.9 * ((j + 0.5) / n)
    const at = pointAt(trunk, f)
    if (r() < 0.72) up = !up
    const L = Math.min(h * (0.17 + r() * 0.15), U * (12 + r() * 9))
    const dx = (r() < 0.5 ? -1 : 1) * U * (2 + r() * 7)
    const node: [number, number] = [at[0] + dx, at[1] + (up ? -L : L)]
    const ctrl: [number, number] = [at[0] + dx * 0.08, at[1] + (up ? -L : L) * 0.55]
    return { f, at, ctrl, node, up }
  })
  return { trunk, nodes }
}

function pointAt(pts: [number, number][], f: number): [number, number] {
  const x = clamp(f) * (pts.length - 1)
  const i = Math.floor(x)
  const k = x - i
  const a = pts[i]
  const b = pts[Math.min(pts.length - 1, i + 1)]
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]
}

function partialTrunk(pts: [number, number][], f: number): string {
  const end = clamp(f) * (pts.length - 1)
  const i = Math.floor(end)
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let k = 1; k <= i; k++) d += `L${pts[k][0].toFixed(1)},${pts[k][1].toFixed(1)}`
  const tip = pointAt(pts, f)
  d += `L${tip[0].toFixed(1)},${tip[1].toFixed(1)}`
  return d
}

function quad(a: [number, number], c: [number, number], b: [number, number], k: number): [number, number] {
  const u = 1 - k
  return [u * u * a[0] + 2 * u * k * c[0] + k * k * b[0], u * u * a[1] + 2 * u * k * c[1] + k * k * b[1]]
}

function partialQuad(a: [number, number], c: [number, number], b: [number, number], p: number): string {
  const steps = 22
  let d = `M${a[0].toFixed(1)},${a[1].toFixed(1)}`
  for (let s = 1; s <= steps; s++) {
    const q = quad(a, c, b, (s / steps) * p)
    d += `L${q[0].toFixed(1)},${q[1].toFixed(1)}`
  }
  return d
}

const sceneCache = new Map<string, Scene>()

export function Branches({ frame, theme, w, h, overlay }: StyleProps): ReactElement | null {
  const gid = 'brg' + useId().replace(/:/g, '')
  const { line, prevLine, t, vis } = frame
  if (!line || w < 10) return null
  const U = unit(w, h, theme.scale)
  const getScene = (ln: LyricLine): Scene => {
    const k = `${ln.start}|${ln.text}|${w}|${h}|${U.toFixed(2)}`
    let s = sceneCache.get(k)
    if (!s) {
      s = buildScene(ln, w, h, U)
      if (sceneCache.size > 60) sceneCache.clear()
      sceneCache.set(k, s)
    }
    return s
  }

  const renderScene = (ln: LyricLine, exiting: number): ReactElement => {
    const sc = getScene(ln)
    const n = ln.words.length
    const wiHere = exiting ? n - 1 : frame.wi
    // trunk tip follows the singing
    let tip: number
    if (exiting) tip = 1
    else if (wiHere < 0) tip = 0
    else {
      const fA = sc.nodes[wiHere].f
      const fB = wiHere < n - 1 ? sc.nodes[wiHere + 1].f : 1
      const wd = ln.words[wiHere]
      const k = wiHere < n - 1 ? easeInOutCubic((t - wd.start) / Math.max(1, wd.end - wd.start)) : easeOutCubic((t - wd.start) / 900)
      const intro = clamp((t - ln.start + 350) / 350)
      tip = Math.min(lerp(fA, fB, k), lerp(0, fA, easeOutCubic(intro)) + (intro >= 1 ? 1 : 0))
    }
    const stroke = withAlpha(theme.text, 0.5)
    const sw = Math.max(1, U * 0.2)
    const tipPt = pointAt(sc.trunk, tip)

    return (
      <g
        opacity={exiting ? 1 - exiting : 1}
        transform={exiting ? `translate(${-easeOutCubic(exiting) * U * 8}, 0)` : undefined}
      >
        <path d={partialTrunk(sc.trunk, tip)} fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
        <circle cx={sc.trunk[0][0]} cy={sc.trunk[0][1]} r={U * 0.35} fill={withAlpha(theme.text, 0.5)} />
        {tip > 0.01 && <circle cx={tipPt[0]} cy={tipPt[1]} r={U * 0.55} fill={withAlpha(theme.text, 0.75)} />}
        {sc.nodes.map((nd, j) => {
          const wd = ln.words[j]
          const started = exiting ? 1 : clamp((t - wd.start + 80) / 340)
          if (started <= 0) return null
          const b = easeOutCubic(started)
          const active = !exiting && j === frame.wi
          const past = exiting || j < frame.wi
          const nodePt = quad(nd.at, nd.ctrl, nd.node, b)
          const Icon = iconFor(wd.text)
          const lblSize = active ? U * 3.1 : U * 1.9
          const lblColor = active ? theme.text : withAlpha(theme.text, past ? 0.42 : 0.6)
          const lx = nd.node[0] + (active ? U * 0.6 : U * 0.2)
          const ly = nd.up ? nd.node[1] - U * 2.4 : nd.node[1] + U * 3.6 + lblSize * 0.4
          const pulse = active ? clamp((t - wd.start) / 700) : 1
          const iconSize = lblSize * 1.05
          const textX = Icon ? lx + iconSize * 0.62 : lx - (active ? 0 : 0)
          return (
            <g key={j}>
              <path d={partialQuad(nd.at, nd.ctrl, nd.node, b)} fill="none" stroke={withAlpha(theme.text, active ? 0.75 : 0.42)} strokeWidth={sw * 0.85} strokeLinecap="round" />
              <circle cx={nd.at[0]} cy={nd.at[1]} r={U * 0.22} fill={stroke} />
              {active && (
                <>
                  <circle cx={nodePt[0]} cy={nodePt[1]} r={U * (1 + pulse * 2.6)} fill="none" stroke={withAlpha(theme.highlight, (1 - pulse) * 0.7)} strokeWidth={sw} />
                  <circle cx={nodePt[0]} cy={nodePt[1]} r={U * 2.2} fill={withAlpha(theme.highlight, 0.18)} filter={`url(#${gid})`} />
                  <circle cx={nodePt[0]} cy={nodePt[1]} r={U * 1.05} fill="none" stroke={theme.text} strokeWidth={sw * 1.1} />
                </>
              )}
              <circle cx={nodePt[0]} cy={nodePt[1]} r={active ? U * 0.5 : U * 0.38} fill={active ? theme.text : withAlpha(theme.text, past ? 0.55 : 0.7)} />
              <g opacity={b}>
                {Icon && (
                  <Icon
                    x={lx - iconSize * 0.5}
                    y={ly - iconSize * 0.82}
                    width={iconSize}
                    height={iconSize}
                    color={active ? theme.text : lblColor}
                    fill={active ? withAlpha(theme.text, 0.22) : 'none'}
                    strokeWidth={active ? 1.6 : 2}
                  />
                )}
                <text
                  x={textX + (Icon ? iconSize * 0.2 : 0)}
                  y={ly}
                  fill={lblColor}
                  fontSize={lblSize}
                  fontWeight={active ? 650 : 500}
                  style={{ fontFamily: theme.font, letterSpacing: '-0.01em', paintOrder: overlay ? 'stroke' : undefined }}
                  stroke={overlay ? 'rgba(0,0,0,0.35)' : undefined}
                  strokeWidth={overlay ? U * 0.35 : undefined}
                >
                  {wd.text}
                </text>
              </g>
            </g>
          )
        })}
      </g>
    )
  }

  const exitK = prevLine ? clamp((t - line.start) / 520) : 1

  return (
    <svg width={w} height={h} style={{ position: 'absolute', inset: 0, opacity: vis, overflow: 'visible' }}>
      <defs>
        <filter id={gid} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={U * 0.9} />
        </filter>
      </defs>
      {prevLine && exitK < 1 && renderScene(prevLine, Math.max(0.001, exitK))}
      {renderScene(line, 0)}
    </svg>
  )
}
