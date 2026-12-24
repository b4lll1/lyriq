import type { ReactElement } from 'react'
import type { LyricLine } from '@shared/types'
import { clamp, easeOutBack, easeOutCubic, easeOutExpo, hash, lerp, measure, rng, withAlpha } from '@/engine/frame'
import { type StyleProps, textShadow, unit } from './types'

/**
 * Ship — words land one by one on a poster-like wall that drifts in 3D.
 * The active word is boxed in the highlight colour; the camera eases toward it.
 */

interface Placed {
  text: string
  x: number
  y: number
  size: number
  w: number
}

const SMALL = new Set(['the', 'a', 'an', 'in', 'on', 'of', 'to', 'and', 'my', 'me', 'i', 'is', 'it', 'at', 'for', 'with', 'you', 'we', 'be', 'so', 'or', 'oh', 'by', 'up', 'as', 'our', 'your'])

const layoutCache = new Map<string, Placed[]>()

function layout(line: LyricLine, fs: number, font: string): Placed[] {
  const key = `${line.start}|${line.text}|${fs.toFixed(1)}|${font}`
  const hit = layoutCache.get(key)
  if (hit) return hit
  const r = rng(hash(line.text))
  const words = line.words.map((w) => {
    const bare = w.text.replace(/[^\p{L}\p{N}']/gu, '').toLowerCase()
    let k = r()
    let size: number
    if (SMALL.has(bare)) size = k < 0.75 ? 0.5 : 0.68
    else if (bare.length >= 5) size = k < 0.6 ? 1 : 0.78
    else size = k < 0.4 ? 1 : k < 0.8 ? 0.74 : 0.56
    const px = fs * size
    return { text: w.text, size: px, w: measure(w.text, px, font, 760) }
  })
  const total = words.reduce((a, w) => a + w.w + w.size * 0.26, 0)
  const rows = clamp(Math.round(words.length / 2.1), 1, 5)
  const maxW = Math.max(...words.map((w) => w.w), (total / rows) * 1.12)

  const rowsArr: (typeof words)[] = [[]]
  let cw = 0
  for (const w of words) {
    const add = (rowsArr[rowsArr.length - 1].length ? w.size * 0.26 : 0) + w.w
    if (cw + add > maxW && rowsArr[rowsArr.length - 1].length) {
      rowsArr.push([w])
      cw = w.w
    } else {
      rowsArr[rowsArr.length - 1].push(w)
      cw += add
    }
  }
  const placed: Placed[] = []
  const heights = rowsArr.map((row) => Math.max(...row.map((w) => w.size)) * 0.98)
  const totalH = heights.reduce((a, b) => a + b, 0)
  let y = -totalH / 2
  rowsArr.forEach((row, ri) => {
    const rh = heights[ri]
    const rw = row.reduce((a, w, i) => a + w.w + (i ? w.size * 0.26 : 0), 0)
    let x = -rw / 2
    row.forEach((w, i) => {
      if (i) x += w.size * 0.26
      // baseline-align within the row
      placed.push({ text: w.text, x: x + w.w / 2, y: y + rh - w.size * 0.5, size: w.size, w: w.w })
      x += w.w
    })
    y += rh
  })
  if (layoutCache.size > 200) layoutCache.clear()
  layoutCache.set(key, placed)
  return placed
}

export function Ship({ frame, theme, w, h, overlay }: StyleProps): ReactElement | null {
  const { line, prevLine, t, wi, vis } = frame
  if (!line) return null
  const U = unit(w, h, theme.scale)
  const fs = U * 6.6
  const placed = layout(line, fs, theme.font)

  // drifting wall
  const ry = Math.sin(t / 3900) * 16
  const rx = Math.cos(t / 5300) * 9 - 3
  const rz = Math.sin(t / 7100) * 2.5

  // camera eases toward the active word
  const a = wi >= 0 ? placed[wi] : placed[0]
  const b = wi > 0 ? placed[wi - 1] : a
  const k = wi >= 0 ? easeOutCubic((t - line.words[wi].start) / 420) : 1
  const camX = lerp(b.x, a.x, k) * 0.35
  const camY = lerp(b.y, a.y, k) * 0.35

  const shadow = textShadow(overlay)
  const dark = '#0b0b10'

  const renderBlock = (pl: Placed[], ln: LyricLine, exiting: number): ReactElement[] =>
    pl.map((p, i) => {
      const word = ln.words[i]
      const landT = (t - word.start + 90) / 520
      if (!exiting && landT <= 0) return <span key={i} />
      const land = exiting ? 1 : clamp(landT)
      const z = (1 - easeOutExpo(land)) * U * 38
      const rot = (1 - easeOutCubic(land)) * (i % 2 ? 18 : -18)
      const op = exiting ? clamp(1 - exiting * 1.7) : clamp(land * 2.2)
      const isActive = !exiting && i === wi && t < word.end + 60
      const boxIn = isActive ? easeOutBack((t - word.start) / 220, 1.2) : 0
      const past = !exiting && (i < wi || (i === wi && !isActive))
      const color = isActive ? dark : past || exiting ? theme.text : theme.text
      return (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate3d(${p.x}px, ${p.y}px, ${z}px) translate(-50%, -50%) rotateY(${rot}deg) scale(${1 + (1 - easeOutExpo(land)) * 0.6})`,
            opacity: op,
            filter: land < 1 ? `blur(${(1 - land) * U * 0.8}px)` : undefined,
            fontSize: p.size,
            fontWeight: 760,
            letterSpacing: '-0.035em',
            lineHeight: 1,
            whiteSpace: 'nowrap',
            color,
            textShadow: isActive ? undefined : shadow
          }}
        >
          {isActive && (
            <span
              style={{
                position: 'absolute',
                inset: `-0.06em -0.14em -0.02em -0.14em`,
                background: theme.highlight,
                borderRadius: '0.1em',
                transform: `scaleX(${boxIn})`,
                transformOrigin: 'left center',
                boxShadow: `0 ${U * 0.8}px ${U * 3}px ${withAlpha(theme.highlight, 0.35)}`,
                zIndex: -1
              }}
            />
          )}
          <span style={{ position: 'relative', opacity: past || isActive || exiting ? 1 : 0.9 }}>{p.text}</span>
        </div>
      )
    })

  const exitK = prevLine ? clamp((t - line.start) / 480) : 1
  const prevPlaced = prevLine && exitK < 1 ? layout(prevLine, fs, theme.font) : null

  return (
    <div style={{ position: 'absolute', inset: 0, perspective: U * 95, fontFamily: theme.font, opacity: vis }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) translate(${-camX}px, ${-camY}px)`
        }}
      >
        {prevPlaced && prevLine && (
          <div
            style={{
              position: 'absolute',
              transformStyle: 'preserve-3d',
              transform: `translate3d(0, ${-easeOutCubic(exitK) * U * 10}px, ${-easeOutCubic(exitK) * U * 60}px) rotateX(${exitK * 25}deg)`
            }}
          >
            {renderBlock(prevPlaced, prevLine, exitK)}
          </div>
        )}
        <div style={{ position: 'absolute', transformStyle: 'preserve-3d' }}>{renderBlock(placed, line, 0)}</div>
      </div>
    </div>
  )
}
