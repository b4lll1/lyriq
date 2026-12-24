import type { ReactElement } from 'react'
import { Stage } from './engine/Stage'
import { DEMO_LYRICS } from './engine/demo'
import { DEFAULT_COLORS } from '@shared/types'
import { MONO, FONTS } from './engine/theme'
import { STYLE_BY_ID } from '@shared/styles'

/** Dev-only harness: #/test?style=ship&t=5000&w=1200&h=500 renders one frozen frame. */
export function TestStage(): ReactElement {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '')
  const style = q.get('style') ?? 'fisheye'
  const t = Number(q.get('t') ?? 5000)
  const overlay = q.get('overlay') === '1'
  const g = STYLE_BY_ID[style]?.gradient ?? ['#111', '#222', '#333']
  const theme = { ...DEFAULT_COLORS, font: FONTS[0].family, mono: MONO, scale: Number(q.get('scale') ?? 1) }
  return (
    <div style={{ position: 'fixed', inset: 0, background: overlay ? 'linear-gradient(135deg,#6b8fb3,#c9d6df 60%,#e8e2d0)' : `linear-gradient(135deg, ${g[0]}, ${g[1]} 55%, ${g[2]})` }}>
      <div style={{ position: 'absolute', left: overlay ? '12%' : 0, right: overlay ? '12%' : 0, top: overlay ? '27%' : 0, height: overlay ? '46%' : '100%' }}>
        <Stage styleId={style} lyrics={DEMO_LYRICS} time={() => t} theme={theme} overlay={overlay} active={false} />
      </div>
    </div>
  )
}
