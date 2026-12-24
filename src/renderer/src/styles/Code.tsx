import type { ReactElement, ReactNode } from 'react'
import type { LyricLine } from '@shared/types'
import { clamp, easeOutCubic, hash, withAlpha } from '@/engine/frame'
import { iconFor } from '@/engine/icons'
import { type StyleProps, textShadow, unit } from './types'

/**
 * Codestyle — each lyric is typed out as a line of code, character by
 * character in time with the singing, under a blinking red cursor.
 */

type Kind = 'kw' | 'id' | 'fn' | 'str' | 'punc' | 'cmt' | 'num'
interface Tok {
  text: string
  kind: Kind
  word?: number // index of the lyric word this token types (undefined = scaffolding)
}

const CURSOR = '#ff3b3b'

/** Turn a lyric line into a believable line of code, deterministically. */
function codify(line: LyricLine, idx: number): Tok[] {
  const words = line.words.map((w) => w.text.replace(/[,.;!?]+$/, ''))
  const n = words.length
  const pattern = hash(line.text + idx) % 6
  const toks: Tok[] = []
  const word = (i: number, kind: Kind = 'id'): void => {
    toks.push({ text: words[i], kind, word: i })
  }
  const p = (text: string, kind: Kind = 'punc'): void => {
    toks.push({ text, kind })
  }
  if (n === 1) {
    word(0, 'fn')
    p('();')
    return toks
  }
  switch (pattern) {
    case 0: {
      // till.the(road)
      for (let i = 0; i < n; i++) {
        if (i === n - 1) {
          p('(')
          word(i, 'str')
          p(')')
        } else {
          word(i, i === n - 2 ? 'fn' : 'id')
          if (i < n - 2) p('.')
        }
      }
      break
    }
    case 1: {
      // let clock = in.the(city, slows, down);
      p('let ', 'kw')
      word(0)
      p(' = ')
      for (let i = 1; i < n; i++) {
        if (i === 1) word(i, n > 2 ? 'fn' : 'id')
        else {
          if (i === 2) p('(')
          else p(', ')
          word(i)
        }
      }
      if (n > 2) p(')')
      p(';')
      break
    }
    case 2: {
      // // a comment that sings
      p('// ', 'cmt')
      for (let i = 0; i < n; i++) {
        if (i) p(' ', 'cmt')
        word(i, 'cmt')
      }
      break
    }
    case 3: {
      // if (moon.hear(us)) { call(her, name) }
      p('if ', 'kw')
      p('(')
      const half = Math.max(1, Math.floor(n / 2))
      for (let i = 0; i < half; i++) {
        if (i) p('.')
        word(i, i === half - 1 && half > 1 ? 'fn' : 'id')
      }
      p(') { ')
      for (let i = half; i < n; i++) {
        if (i > half) p(i === half + 1 ? '(' : ', ')
        word(i, i === half ? 'fn' : 'id')
      }
      if (n - half > 1) p(')')
      p(' }')
      break
    }
    case 4: {
      // return "every star is a heart";
      p('return ', 'kw')
      p('"', 'str')
      for (let i = 0; i < n; i++) {
        if (i) p(' ', 'str')
        word(i, 'str')
      }
      p('";', 'str')
      break
    }
    default: {
      // await run(with, me).till(morning)
      p('await ', 'kw')
      word(0, 'fn')
      p('(')
      for (let i = 1; i < n - 1; i++) {
        if (i > 1) p(', ')
        word(i)
      }
      p(')')
      p('.')
      word(n - 1, 'fn')
      p('()')
      break
    }
  }
  return toks
}

const codeCache = new Map<string, Tok[]>()
function codeFor(line: LyricLine, idx: number): Tok[] {
  const k = `${idx}|${line.text}`
  let c = codeCache.get(k)
  if (!c) {
    c = codify(line, idx)
    if (codeCache.size > 300) codeCache.clear()
    codeCache.set(k, c)
  }
  return c
}

export function makeCode(icons: boolean) {
  return function Code({ frame, theme, w, h, overlay, mini }: StyleProps): ReactElement | null {
    const { line, li, lines, t, vis } = frame
    if (!line) return null
    const U = unit(w, h, theme.scale)
    const fs = U * 2.8
    const lh = fs * 1.75

    const colors: Record<Kind, string> = {
      kw: theme.highlight,
      id: theme.text,
      fn: mixLight(theme.text),
      str: theme.secondary,
      punc: withAlpha(theme.secondary, 0.75),
      cmt: withAlpha(theme.secondary, 0.8),
      num: theme.highlight
    }

    const history = 3
    const first = Math.max(0, li - history)
    const rows: ReactElement[] = []
    // scroll: when a new line starts, the block slides up one row
    const slide = 1 - easeOutCubic((t - line.start) / 320)

    for (let r = first; r <= li; r++) {
      const ln = lines[r]
      const toks = codeFor(ln, r)
      const isCur = r === li
      const age = li - r
      const rowOpacity = isCur ? 1 : clamp(0.62 - (age - 1) * 0.18, 0.1, 0.62)
      const parts: ReactNode[] = []
      let cursorAfter = -1
      let typing = false

      toks.forEach((tok, ti) => {
        let shown = tok.text
        if (isCur) {
          if (tok.word !== undefined) {
            const wd = ln.words[tok.word]
            const k = clamp((t - wd.start) / typeDur(ln, tok))
            const chars = Math.round(k * tok.text.length)
            shown = tok.text.slice(0, chars)
            if (k > 0 && k < 1) typing = true
            if (chars > 0) cursorAfter = ti
          } else {
            // scaffolding appears once the previous lyric word has been typed
            const prev = [...toks.slice(0, ti)].reverse().find((x) => x.word !== undefined)
            const at = prev ? typedEnd(ln, prev) : ln.start - 10
            shown = t >= at ? tok.text : ''
            if (shown) cursorAfter = ti
          }
        }
        if (!shown) return
        const Icon = icons && tok.word !== undefined && shown === tok.text ? iconFor(tok.text) : null
        const activeWord = isCur && tok.word !== undefined && tok.word === frame.wi && t < ln.words[tok.word].end
        parts.push(
          <span
            key={ti}
            style={{
              color: colors[tok.kind],
              fontStyle: tok.kind === 'cmt' ? 'italic' : undefined,
              fontWeight: tok.kind === 'kw' ? 650 : activeWord ? 620 : 500,
              textShadow: activeWord ? `0 0 ${U * 1.6}px ${withAlpha(colors[tok.kind], 0.6)}` : undefined
            }}
          >
            {Icon && (
              <Icon
                size={fs * 0.92}
                strokeWidth={2.2}
                style={{ verticalAlign: '-0.14em', marginRight: fs * 0.3, color: theme.highlight }}
              />
            )}
            {shown}
          </span>
        )
      })

      const blinkOn = typing || Math.floor(t / 530) % 2 === 0
      rows.push(
        <div key={r} style={{ display: 'flex', alignItems: 'baseline', height: lh, opacity: rowOpacity, whiteSpace: 'pre' }}>
          <span style={{ width: fs * 2.6, flex: 'none', textAlign: 'right', paddingRight: fs * 1.1, color: withAlpha(theme.secondary, isCur ? 0.55 : 0.3), fontSize: fs * 0.78 }}>
            {r + 1}
          </span>
          <span>
            {parts}
            {isCur && (
              <span
                style={{
                  display: 'inline-block',
                  width: fs * 0.58,
                  height: fs * 1.08,
                  marginLeft: cursorAfter >= 0 ? fs * 0.06 : 0,
                  verticalAlign: '-0.2em',
                  background: CURSOR,
                  opacity: blinkOn ? 1 : 0,
                  boxShadow: `0 0 ${U * 1.4}px ${withAlpha(CURSOR, 0.7)}`,
                  borderRadius: fs * 0.06
                }}
              />
            )}
          </span>
        </div>
      )
    }

    const blockH = rows.length * lh
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: vis,
          fontFamily: theme.mono,
          fontSize: fs,
          letterSpacing: '-0.01em',
          textShadow: textShadow(overlay)
        }}
      >
        <div
          style={{
            transform: `translateY(${-(blockH / 2 - lh / 2) + slide * lh}px)`,
            minWidth: mini ? undefined : Math.min(w * 0.7, fs * 34),
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 38%, black 100%)'
          }}
        >
          {rows}
        </div>
      </div>
    )
  }
}

function typeDur(ln: LyricLine, tok: Tok): number {
  const wd = ln.words[tok.word!]
  return Math.min(Math.max(60, wd.end - wd.start), Math.max(120, tok.text.length * 85))
}

function typedEnd(ln: LyricLine, tok: Tok): number {
  return ln.words[tok.word!].start + typeDur(ln, tok)
}

function mixLight(hex: string): string {
  return hex
}

export const Codestyle = makeCode(false)
export const CodestyleVisual = makeCode(true)
