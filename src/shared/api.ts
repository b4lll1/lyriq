import type { AppState, Settings } from './types'

/** The bridge exposed to renderer windows as `window.lyriq`. */
export interface LyriqApi {
  getState(): Promise<AppState>
  onState(cb: (s: AppState) => void): () => void
  onMaximized(cb: (m: boolean) => void): () => void
  setSettings(patch: Partial<Settings>): void
  nudge(deltaMs: number): void
  resetOffset(): void
  connectSpotify(): Promise<{ ok: boolean; error?: string }>
  disconnectSpotify(): void
  refreshLyrics(): void
  minimize(): void
  maximize(): void
  close(): void
  quit(): void
  openExternal(url: string): void
  getLoginItem(): Promise<boolean>
  setLoginItem(on: boolean): void
  openStage(): void
  closeStage(): void
  toggleStageFullscreen(): void
}
