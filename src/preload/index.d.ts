import type { LyriqApi } from '../shared/api'
declare global {
  interface Window {
    lyriq?: LyriqApi
  }
}
export {}
