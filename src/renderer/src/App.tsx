import type { ReactElement } from 'react'
import { MainWindow } from './ui/MainWindow'
import { Overlay } from './overlay/Overlay'
import { TestStage } from './TestStage'
import { StageView } from './stage/StageView'

export function App(): ReactElement {
  const route = location.hash.replace(/^#/, '')
  if (route.startsWith('/overlay')) return <Overlay />
  if (route.startsWith('/test')) return <TestStage />
  if (route.startsWith('/stage')) return <StageView />
  return <MainWindow />
}
