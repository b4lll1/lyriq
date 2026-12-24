import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { AppState, Settings } from '@shared/types'
import type { LyriqApi } from '@shared/api'

const api: LyriqApi = {
  getState: (): Promise<AppState> => ipcRenderer.invoke('state:get'),
  onState: (cb: (s: AppState) => void): (() => void) => {
    const h = (_e: IpcRendererEvent, s: AppState): void => cb(s)
    ipcRenderer.on('state', h)
    return () => ipcRenderer.removeListener('state', h)
  },
  onMaximized: (cb: (m: boolean) => void): (() => void) => {
    const h = (_e: IpcRendererEvent, m: boolean): void => cb(m)
    ipcRenderer.on('maximized', h)
    return () => ipcRenderer.removeListener('maximized', h)
  },
  setSettings: (patch: Partial<Settings>): void => ipcRenderer.send('settings:set', patch),
  nudge: (deltaMs: number): void => ipcRenderer.send('offset:nudge', deltaMs),
  resetOffset: (): void => ipcRenderer.send('offset:reset'),
  connectSpotify: (): Promise<{ ok: boolean; error?: string }> => ipcRenderer.invoke('spotify:connect'),
  disconnectSpotify: (): void => ipcRenderer.send('spotify:disconnect'),
  refreshLyrics: (): void => ipcRenderer.send('lyrics:refresh'),
  minimize: (): void => ipcRenderer.send('win:minimize'),
  maximize: (): void => ipcRenderer.send('win:maximize'),
  close: (): void => ipcRenderer.send('win:close'),
  quit: (): void => ipcRenderer.send('app:quit'),
  openExternal: (url: string): void => ipcRenderer.send('open:external', url),
  getLoginItem: (): Promise<boolean> => ipcRenderer.invoke('login-item:get'),
  setLoginItem: (on: boolean): void => ipcRenderer.send('login-item:set', on),
  openStage: (): void => ipcRenderer.send('stage:open'),
  closeStage: (): void => ipcRenderer.send('stage:close'),
  toggleStageFullscreen: (): void => ipcRenderer.send('stage:fullscreen')
}


contextBridge.exposeInMainWorld('lyriq', api)
