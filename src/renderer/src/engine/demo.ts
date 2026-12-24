import { estimateWords } from '@shared/lrc'
import type { LyricLine, Lyrics } from '@shared/types'

// Original demo lyrics (written for Lyriq) used for previews when nothing plays.
const DEMO: [number, string][] = [
  [600, 'clock in, the city slows down'],
  [3900, 'gold on the water, fire in the sky'],
  [7600, 'the moon can hear us call her name'],
  [11200, 'run with me till the morning light'],
  [14800, 'every star is a heart that stayed awake'],
  [18600, 'we could drive till the road runs out'],
  [22200, 'rain on the window, music in my head'],
  [25800, 'dance like the night will never end']
]
export const DEMO_LENGTH = 30000

function build(): Lyrics {
  const lines: LyricLine[] = DEMO.map(([start, text], i) => {
    const next = DEMO[i + 1]?.[0] ?? DEMO_LENGTH
    const end = Math.min(next - 350, start + 2900)
    return { text, start, end, words: estimateWords(text, start, end) }
  })
  return { lines, timing: 'line', source: 'demo' }
}

export const DEMO_LYRICS = build()
