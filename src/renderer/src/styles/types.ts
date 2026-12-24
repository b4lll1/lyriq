import type { Frame } from '@/engine/frame'
import type { Theme } from '@/engine/theme'

export interface StyleProps {
  frame: Frame
  theme: Theme
  w: number
  h: number
  mini?: boolean
  overlay?: boolean
}

/** Base unit: 1U ≈ 1% of the stage's usable size, scaled by the Size slider. */
export function unit(w: number, h: number, scale: number): number {
  return (Math.min(w, h * 1.7) / 100) * scale
}

export function textShadow(overlay?: boolean): string | undefined {
  return overlay ? '0 2px 16px rgba(0,0,0,.55), 0 0 2px rgba(0,0,0,.45)' : undefined
}
