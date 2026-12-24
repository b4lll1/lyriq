import type { ComponentType } from 'react'
import type { StyleProps } from './types'
import { Ship } from './Ship'
import { Fisheye, FisheyeVisual, Visual } from './Stack'
import { Codestyle, CodestyleVisual } from './Code'
import { Branches } from './Branches'
import { Web } from './Web'
import { Constellation } from './Constellation'
import { Native } from './Native'

export const RENDERERS: Record<string, ComponentType<StyleProps>> = {
  ship: Ship,
  fisheye: Fisheye,
  visual: Visual,
  'fisheye-visual': FisheyeVisual,
  codestyle: Codestyle,
  'codestyle-visual': CodestyleVisual,
  branches: Branches,
  web: Web,
  constellation: Constellation,
  native: Native
}
