import type { AppState, FontKey, Palette } from '@shared/types'
import { DEFAULT_COLORS } from '@shared/types'
import { STYLE_BY_ID } from '@shared/styles'

export interface Theme extends Palette {
  font: string
  mono: string
  scale: number
}

export const FONTS: { key: FontKey; name: string; family: string; hint: string }[] = [
  { key: 'sans', name: 'Grotesk', family: "'Inter Variable', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif", hint: 'Clean, neutral' },
  { key: 'rounded', name: 'Rounded', family: "'Nunito Variable', 'Segoe UI', system-ui, sans-serif", hint: 'Soft and friendly' },
  { key: 'serif', name: 'Editorial', family: "'Newsreader Variable', Georgia, serif", hint: 'Bookish serif' },
  { key: 'neue', name: 'Neue', family: "Arimo, 'Helvetica Neue', Arial, sans-serif", hint: 'Swiss classic' },
  { key: 'geo', name: 'Humanist', family: "'Figtree Variable', 'Avenir Next', 'Segoe UI', sans-serif", hint: 'Warm geometric' },
  { key: 'futura', name: 'Futura', family: "'Jost Variable', Futura, 'Century Gothic', sans-serif", hint: 'Pure geometry' },
  { key: 'didot', name: 'Didone', family: "'Bodoni Moda Variable', Didot, 'Bodoni MT', serif", hint: 'High-fashion contrast' }
]

export const MONO = "'JetBrains Mono Variable', 'Cascadia Code', Consolas, monospace"

export function fontFamily(key: FontKey): string {
  return (FONTS.find((f) => f.key === key) ?? FONTS[0]).family
}

export function themeFor(state: AppState | null, styleId: string): Theme {
  const s = state?.settings
  const meta = STYLE_BY_ID[styleId]
  let pal: Palette = s?.colors ?? DEFAULT_COLORS
  if (s?.matchAlbum && state?.albumPalette && !meta?.ownColors) pal = state.albumPalette
  return { ...pal, font: fontFamily(s?.font ?? 'sans'), mono: MONO, scale: s?.size ?? 1 }
}
