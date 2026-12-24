import type { ReactElement } from 'react'
import { clamp, easeOutBack, easeOutCubic, hash, measure, wrap } from '@/engine/frame'
import { type StyleProps, unit } from './types'

/** Native Design — the song as a message thread, one bubble per line. Keeps its own colours. */

const SENT_A = '#0a84ff'
const SENT_B = '#0a6cf0'
const RECV = '#2c2c2e'
const SANS = "'Inter Variable', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"

function isReceived(text: string, idx: number): boolean {
  return (hash(text) + idx) % 3 === 0
}

export function Native({ frame, theme, w, h, overlay, mini }: StyleProps): ReactElement | null {
  void theme.text // Native Design keeps its own colours
  const { line, li, lines, t, vis, nextLine } = frame
  if (!line) return null
  const U = unit(w, h, theme.scale)
  const fs = U * 2.5
  const lh = fs * 1.3
  const colW = Math.min(w * 0.46, U * 48)
  const maxBubble = colW * 0.78
  const padX = fs * 0.78
  const padY = fs * 0.46

  const first = Math.max(0, li - 5)
  const items = []
  for (let i = first; i <= li; i++) {
    const ln = lines[i]
    const rows = wrap(ln.text, fs, SANS, maxBubble - padX * 2, 450)
    const widest = Math.max(...rows.map((r) => measureRow(r, fs)))
    items.push({ i, ln, rows, bw: widest + padX * 2 + 1, bh: rows.length * lh + padY * 2, recv: isReceived(ln.text, i) })
  }

  // typing indicator before an incoming line
  const showTyping = !!nextLine && isReceived(nextLine.text, li + 1) && nextLine.start - t < 1500 && nextLine.start > t && t > line.end + 150
  const typingH = fs * 2

  const appear = clamp((t - line.start + 140) / 420)
  const gapSame = fs * 0.32
  const gapSwitch = fs * 0.95

  // bottom-up layout
  const bottom = h * 0.64
  let y = bottom - (showTyping ? typingH + gapSwitch : 0)
  const placed: { top: number; it: (typeof items)[number]; tail: boolean }[] = []
  for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k]
    const next = items[k + 1]
    const tail = !next || next.recv !== it.recv
    if (next) y -= next.recv === it.recv ? gapSame : gapSwitch
    y -= it.bh
    placed.unshift({ top: y, it, tail })
  }
  const newest = items[items.length - 1]
  const prevItem = items[items.length - 2]
  const shift = (1 - easeOutCubic(appear)) * (newest.bh + (prevItem ? (prevItem.recv === newest.recv ? gapSame : gapSwitch) : 0))

  const left = w / 2 - colW / 2
  const els: ReactElement[] = []

  placed.forEach(({ top, it, tail }) => {
    const isNew = it.i === li
    const yy = top + shift
    const fadeTop = clamp((yy - h * 0.02) / (h * 0.16))
    const a = isNew ? easeOutBack(appear, 1.4) : 1
    const op = (isNew ? clamp(appear * 3) : 1) * fadeTop
    if (op <= 0.01) return
    const x = it.recv ? left : left + colW - it.bw
    let wordIdx = 0
    els.push(
      <div
        key={it.i}
        style={{
          position: 'absolute',
          left: x,
          top: yy,
          width: it.bw,
          height: it.bh,
          padding: `${padY}px ${padX}px`,
          boxSizing: 'border-box',
          borderRadius: fs * 0.95,
          borderBottomRightRadius: !it.recv && tail ? fs * 0.3 : fs * 0.95,
          borderBottomLeftRadius: it.recv && tail ? fs * 0.3 : fs * 0.95,
          background: it.recv ? RECV : `linear-gradient(180deg, ${SENT_A}, ${SENT_B})`,
          color: '#fff',
          fontFamily: SANS,
          fontSize: fs,
          lineHeight: `${lh}px`,
          fontWeight: 450,
          letterSpacing: '-0.01em',
          opacity: op,
          transform: `scale(${a})`,
          transformOrigin: it.recv ? 'bottom left' : 'bottom right',
          boxShadow: overlay ? '0 6px 24px rgba(0,0,0,.35)' : '0 4px 18px rgba(0,0,0,.18)',
          whiteSpace: 'nowrap'
        }}
      >
        {it.rows.map((row, r) => (
          <div key={r}>
            {row.split(/\s+/).map((wd, j) => {
              const idx = wordIdx++
              const sung = !isNew || idx <= frame.wi
              const k = isNew && idx === frame.wi ? clamp(frame.wp * 2.5) : 1
              return (
                <span key={j} style={{ opacity: sung ? 0.55 + 0.45 * k : 0.5 }}>
                  {j ? ' ' : ''}
                  {wd}
                </span>
              )
            })}
          </div>
        ))}
        {tail && (
          <svg
            width={fs * 0.9}
            height={fs * 0.9}
            viewBox="0 0 20 20"
            style={{ position: 'absolute', bottom: 0, [it.recv ? 'left' : 'right']: -fs * 0.32, transform: it.recv ? 'scaleX(-1)' : undefined }}
          >
            <path d="M0 0 C 2 12, 8 18, 20 20 C 10 20, 4 18, 0 14 Z" fill={it.recv ? RECV : SENT_B} />
          </svg>
        )}
      </div>
    )
    if (!it.recv && it.i === li && appear >= 1 && !showTyping) {
      els.push(
        <div key="delivered" style={{ position: 'absolute', top: yy + it.bh + fs * 0.25, left: left + colW - fs * 6, width: fs * 6, textAlign: 'right', fontFamily: SANS, fontSize: fs * 0.62, color: 'rgba(235,235,245,.55)', fontWeight: 500, opacity: clamp((t - line.start - 500) / 300) }}>
          Delivered
        </div>
      )
    }
  })

  if (showTyping) {
    const k = clamp((t - (nextLine!.start - 1500)) / 250)
    els.push(
      <div key="typing" style={{ position: 'absolute', left, top: bottom - typingH, height: typingH, width: fs * 3.8, borderRadius: fs, background: RECV, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: fs * 0.28, transform: `scale(${easeOutBack(k)})`, transformOrigin: 'bottom left', opacity: k }}>
        {[0, 1, 2].map((d) => (
          <span key={d} style={{ width: fs * 0.42, height: fs * 0.42, borderRadius: '50%', background: '#9a9aa0', opacity: 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t / 160 - d * 0.9)), transform: `translateY(${Math.sin(t / 160 - d * 0.9) * -fs * 0.08}px)` }} />
        ))}
      </div>
    )
  }

  const topY = placed.length ? placed[0].top + shift : bottom
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: vis }}>
      {!overlay && !mini && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: Math.max(h * 0.08, topY - fs * 2.2), textAlign: 'center', fontFamily: SANS, fontSize: fs * 0.62, color: 'rgba(235,235,245,.5)', fontWeight: 600, letterSpacing: '.02em' }}>
          Today <span style={{ fontWeight: 400 }}>9:41 PM</span>
        </div>
      )}
      {els}
    </div>
  )
}

function measureRow(text: string, fs: number): number {
  return measure(text, fs, SANS, 450)
}
