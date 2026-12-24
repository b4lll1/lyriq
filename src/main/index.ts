import { app, BrowserWindow, ipcMain, Menu, nativeImage, powerSaveBlocker, screen, shell, Tray } from 'electron'
import { join } from 'path'
import { JsonStore } from './store'
import { Spotify, type SpotifyNowPlaying } from './spotify'
import { WinMedia, type SystemNowPlaying } from './winmedia'
import { LyricsService } from './lyrics'
import { paletteFromUrl } from './colors'
import {
  DEFAULT_SETTINGS,
  type AppState,
  type DisplayInfo,
  type Lyrics,
  type Palette,
  type Playback,
  type PlayerStatus,
  type Settings
} from '@shared/types'
import { STYLE_LIST } from '@shared/styles'

const isDev = !app.isPackaged && !!process.env['ELECTRON_RENDERER_URL']

if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

app.setAppUserModelId('com.umeraamir.lyriq')
// Smooth animations in transparent overlays.
app.commandLine.appendSwitch('enable-gpu-rasterization')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

let settingsStore: JsonStore<Settings>
let spotify: Spotify
let winMedia: WinMedia
let lyricsService: LyricsService

let mainWin: BrowserWindow | null = null
const overlays = new Map<number, BrowserWindow>()
let stageWin: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
let keepAwakeId: number | null = null

const state: Omit<AppState, 'settings' | 'status' | 'displays'> & { status: PlayerStatus } = {
  playback: { track: null, playing: false, positionMs: 0, at: Date.now(), source: null },
  lyrics: null,
  albumPalette: null,
  offsetMs: 0,
  appFocused: false,
  stageOpen: false,
  platform: process.platform,
  status: {
    spotify: { configured: false, connected: false, running: false },
    system: { available: process.platform === 'win32', running: false },
    lyricsState: 'idle',
    lyricsTiming: 'none'
  }
}

let spNow: SpotifyNowPlaying | null = null
let sysNow: SystemNowPlaying | null = null

// ───────────────────────────── state broadcast ─────────────────────────────

function displays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || (d.id === primary ? 'Built-in / Primary display' : `Display ${i + 1}`),
    primary: d.id === primary,
    width: d.size.width,
    height: d.size.height
  }))
}

function fullState(): AppState {
  const s = settingsStore.data
  state.status.spotify = {
    configured: !!s.spotifyClientId,
    connected: spotify.connected,
    user: spotify.user,
    error: spotify.lastError,
    running: !!spNow?.track
  }
  state.status.system = {
    available: winMedia.available,
    running: winMedia.running && !!sysNow?.track,
    app: sysNow?.app,
    error: winMedia.error
  }
  return { ...state, settings: s, displays: displays() }
}

let broadcastQueued = false
function broadcast(): void {
  if (broadcastQueued) return
  broadcastQueued = true
  setImmediate(() => {
    broadcastQueued = false
    const st = fullState()
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('state', st)
    syncOverlayVisibility()
    syncKeepAwake()
    rebuildTray()
  })
}

// ───────────────────────────── playback merge ─────────────────────────────

function predicted(p: Playback, at: number): number {
  return p.positionMs + (p.playing ? at - p.at : 0)
}

function choosePlayback(): void {
  let next: Playback
  if (spotify.connected && spNow?.track) {
    next = { track: spNow.track, playing: spNow.playing, positionMs: spNow.positionMs, at: spNow.at, source: 'spotify', app: 'Spotify' }
  } else if (sysNow?.track) {
    next = { track: sysNow.track, playing: sysNow.playing, positionMs: sysNow.positionMs, at: sysNow.at, source: 'system', app: sysNow.app }
  } else {
    next = { track: null, playing: false, positionMs: 0, at: Date.now(), source: null }
  }

  const prev = state.playback
  const sameTrack = prev.track?.id === next.track?.id
  // Anti-jitter: keep the old anchor if it still predicts the position well.
  if (sameTrack && prev.playing === next.playing && next.playing) {
    const drift = predicted(next, Date.now()) - predicted(prev, Date.now())
    if (Math.abs(drift) < 280) return
  }
  if (sameTrack && !next.playing && !prev.playing && Math.abs(next.positionMs - prev.positionMs) < 50) return

  state.playback = next
  if (!sameTrack) onTrackChanged()
  broadcast()
}

let lyricsReq = 0
async function onTrackChanged(force = false): Promise<void> {
  const track = state.playback.track
  state.offsetMs = 0
  state.lyrics = null
  state.albumPalette = null
  const req = ++lyricsReq
  if (!track) {
    state.status.lyricsState = 'idle'
    state.status.lyricsTiming = 'none'
    broadcast()
    return
  }
  state.status.lyricsState = 'searching'
  broadcast()

  if (track.artUrl) {
    paletteFromUrl(track.artUrl).then((p: Palette | null) => {
      if (req !== lyricsReq) return
      state.albumPalette = p
      broadcast()
    })
  }

  try {
    const l: Lyrics = await lyricsService.get(track, force)
    if (req !== lyricsReq) return
    state.lyrics = l.lines.length ? l : null
    state.status.lyricsState = l.lines.length ? 'found' : 'missing'
    state.status.lyricsTiming = l.timing
    state.status.lyricsSource = l.source
  } catch (e) {
    if (req !== lyricsReq) return
    console.error('[lyrics]', e)
    state.status.lyricsState = 'error'
  }
  broadcast()
}

// Spotify polling: adaptive interval, can be kicked early.
let pollTimer: NodeJS.Timeout | null = null
async function pollSpotify(): Promise<void> {
  if (pollTimer) clearTimeout(pollTimer)
  pollTimer = null
  if (spotify.connected) {
    const np = await spotify.nowPlaying()
    if (np) {
      spNow = np
      choosePlayback()
    } else broadcast() // surface errors
  }
  const interval = !spotify.connected ? 4000 : spNow?.playing ? 1000 : 2500
  pollTimer = setTimeout(pollSpotify, interval)
}

// ───────────────────────────── windows ─────────────────────────────

function loadRoute(win: BrowserWindow, route: string): void {
  if (isDev) win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#${route}`)
  else win.loadFile(join(__dirname, '../renderer/index.html'), { hash: route })
}

const preload = join(__dirname, '../preload/index.js')

function iconPath(): string {
  return app.isPackaged ? join(process.resourcesPath, 'resources', 'icon.png') : join(__dirname, '../../resources/icon.png')
}

function createMainWindow(): void {
  mainWin = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 660,
    show: false,
    frame: false,
    backgroundColor: '#000000',
    title: 'Lyriq',
    icon: iconPath(),
    webPreferences: { preload, sandbox: false, contextIsolation: true, backgroundThrottling: false }
  })
  mainWin.once('ready-to-show', () => mainWin?.show())
  mainWin.on('focus', () => {
    state.appFocused = true
    broadcast()
  })
  mainWin.on('blur', () => {
    state.appFocused = false
    broadcast()
  })
  mainWin.on('hide', () => {
    state.appFocused = false
    broadcast()
  })
  mainWin.on('maximize', () => mainWin?.webContents.send('maximized', true))
  mainWin.on('unmaximize', () => mainWin?.webContents.send('maximized', false))
  mainWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      mainWin?.hide()
    }
  })
  mainWin.webContents.on('console-message', (e: any) => {
    if (e?.level === 'error' || e?.level === 3) console.error('[renderer]', e.message ?? e)
  })
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  loadRoute(mainWin, '/main')
}

function showMain(): void {
  if (!mainWin || mainWin.isDestroyed()) createMainWindow()
  else {
    if (mainWin.isMinimized()) mainWin.restore()
    mainWin.show()
    mainWin.focus()
  }
}

function enabledDisplayIds(): Set<number> {
  const s = settingsStore.data
  const all = screen.getAllDisplays()
  const primary = screen.getPrimaryDisplay().id
  const ids = new Set<number>()
  for (const d of all) {
    const flag = s.displays[String(d.id)]
    if (flag === true || (flag === undefined && d.id === primary)) ids.add(d.id)
  }
  if (!ids.size) ids.add(primary)
  return ids
}

function syncOverlays(): void {
  const want = enabledDisplayIds()
  for (const [id, w] of overlays) {
    if (!want.has(id) || w.isDestroyed()) {
      if (!w.isDestroyed()) w.destroy()
      overlays.delete(id)
    }
  }
  for (const d of screen.getAllDisplays()) {
    if (!want.has(d.id)) continue
    const existing = overlays.get(d.id)
    if (existing) {
      existing.setBounds(d.bounds)
      continue
    }
    const w = new BrowserWindow({
      ...d.bounds,
      transparent: true,
      backgroundColor: '#00000000',
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      alwaysOnTop: true,
      show: false,
      title: 'Lyriq Overlay',
      webPreferences: { preload, sandbox: false, contextIsolation: true, backgroundThrottling: false }
    })
    w.setAlwaysOnTop(true, 'screen-saver')
    w.setIgnoreMouseEvents(true)
    w.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    w.setMenu(null)
    loadRoute(w, `/overlay?display=${d.id}`)
    w.webContents.once('did-finish-load', () => syncOverlayVisibility())
    overlays.set(d.id, w)
  }
}

function syncOverlayVisibility(): void {
  const s = settingsStore.data
  const show = s.showLyrics && !!state.lyrics && !!state.playback.track && !state.stageOpen
  for (const w of overlays.values()) {
    if (w.isDestroyed()) continue
    if (show && !w.isVisible()) {
      w.showInactive()
      w.setAlwaysOnTop(true, 'screen-saver')
    } else if (!show && w.isVisible()) w.hide()
  }
}

function syncKeepAwake(): void {
  const want = settingsStore.data.keepAwake && state.playback.playing
  if (want && keepAwakeId === null) keepAwakeId = powerSaveBlocker.start('prevent-display-sleep')
  if (!want && keepAwakeId !== null) {
    powerSaveBlocker.stop(keepAwakeId)
    keepAwakeId = null
  }
}

// ───────────────────────────── fullscreen stage ─────────────────────────────

/** Full-screen lyrics window with its own background (no transparency). */
function openStage(): void {
  if (stageWin && !stageWin.isDestroyed()) {
    stageWin.show()
    stageWin.focus()
    return
  }
  const anchor = mainWin && !mainWin.isDestroyed() && mainWin.isVisible() ? mainWin.getBounds() : null
  const d = anchor ? screen.getDisplayMatching(anchor) : screen.getPrimaryDisplay()
  stageWin = new BrowserWindow({
    ...d.bounds,
    frame: false,
    show: false,
    backgroundColor: '#000000',
    title: 'Lyriq — Fullscreen',
    icon: iconPath(),
    webPreferences: { preload, sandbox: false, contextIsolation: true, backgroundThrottling: false }
  })
  stageWin.setMenu(null)
  stageWin.once('ready-to-show', () => {
    stageWin?.setFullScreen(true)
    stageWin?.show()
    stageWin?.focus()
  })
  stageWin.on('closed', () => {
    stageWin = null
    state.stageOpen = false
    broadcast()
  })
  loadRoute(stageWin, '/stage')
  state.stageOpen = true
  broadcast()
}

function closeStage(): void {
  if (stageWin && !stageWin.isDestroyed()) stageWin.close()
}

// ───────────────────────────── tray ─────────────────────────────

let trayKey = ''
function rebuildTray(): void {
  if (!tray) return
  const s = settingsStore.data
  const p = state.playback
  const key = JSON.stringify([s.style, s.pinned, s.showLyrics, p.track?.id, spotify.connected])
  if (key === trayKey) return
  trayKey = key
  const pinned = STYLE_LIST.filter((st) => s.pinned.includes(st.id))
  const menu = Menu.buildFromTemplate([
    { label: p.track ? `♪  ${p.track.title} — ${p.track.artist}`.slice(0, 60) : 'Nothing playing', enabled: false },
    { type: 'separator' },
    { label: 'Show lyrics', type: 'checkbox', checked: s.showLyrics, click: (i) => setSettings({ showLyrics: i.checked }) },
    { type: 'separator' },
    { label: 'Pinned styles', enabled: false },
    ...pinned.map((st) => ({
      label: st.name,
      type: 'radio' as const,
      checked: s.style === st.id,
      click: () => setSettings({ style: st.id })
    })),
    { type: 'separator' },
    { label: 'Fullscreen lyrics', click: openStage },
    { label: 'Open Lyriq', click: showMain },
    { label: spotify.connected ? 'Spotify connected' : 'Connect Spotify…', enabled: !spotify.connected, click: showMain },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        quitting = true
        app.quit()
      }
    }
  ])
  tray.setContextMenu(menu)
  tray.setToolTip(p.track ? `Lyriq — ${p.track.title}` : 'Lyriq')
}

function createTray(): void {
  const img = nativeImage.createFromPath(iconPath()).resize({ width: 16, height: 16 })
  tray = new Tray(img)
  tray.on('click', showMain)
  trayKey = ''
  rebuildTray()
}

// ───────────────────────────── settings & IPC ─────────────────────────────

function setSettings(patch: Partial<Settings>): void {
  const s = settingsStore.data
  const displaysChanged = patch.displays && JSON.stringify(patch.displays) !== JSON.stringify(s.displays)
  Object.assign(s, patch)
  settingsStore.save()
  if (displaysChanged) syncOverlays()
  broadcast()
}

function registerIpc(): void {
  ipcMain.handle('state:get', () => fullState())
  ipcMain.on('settings:set', (_e, patch: Partial<Settings>) => setSettings(patch))
  ipcMain.on('offset:nudge', (_e, delta: number) => {
    state.offsetMs = Math.max(-5000, Math.min(5000, state.offsetMs + delta))
    broadcast()
  })
  ipcMain.on('offset:reset', () => {
    state.offsetMs = 0
    broadcast()
  })
  ipcMain.handle('spotify:connect', async () => {
    try {
      await spotify.connect(settingsStore.data.spotifyClientId)
      pollSpotify()
      return { ok: true }
    } catch (e: any) {
      spotify.lastError = e?.message
      broadcast()
      return { ok: false, error: e?.message }
    }
  })
  ipcMain.on('spotify:disconnect', () => {
    spotify.disconnect()
    spNow = null
    choosePlayback()
  })
  ipcMain.on('lyrics:refresh', () => onTrackChanged(true))
  ipcMain.on('win:minimize', () => mainWin?.minimize())
  ipcMain.on('win:maximize', () => (mainWin?.isMaximized() ? mainWin.unmaximize() : mainWin?.maximize()))
  ipcMain.on('win:close', () => mainWin?.hide())
  ipcMain.on('app:quit', () => {
    quitting = true
    app.quit()
  })
  ipcMain.on('open:external', (_e, url: string) => {
    if (/^https:\/\/(developer\.spotify\.com|lrclib\.net|github\.com)\//.test(url)) shell.openExternal(url)
  })
  ipcMain.on('stage:open', openStage)
  ipcMain.on('stage:close', closeStage)
  ipcMain.on('stage:fullscreen', () => {
    if (stageWin && !stageWin.isDestroyed()) stageWin.setFullScreen(!stageWin.isFullScreen())
  })
  ipcMain.handle('login-item:get', () => app.getLoginItemSettings().openAtLogin)
  ipcMain.on('login-item:set', (_e, on: boolean) => app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }))
}

function startDemo(): void {
  const lrc = [
    '[00:00.60]clock in, the city slows down',
    '[00:03.90]gold on the water, fire in the sky',
    '[00:07.60]the moon can hear us call her name',
    '[00:11.20]run with me till the morning light',
    '[00:14.80]every star is a heart that stayed awake',
    '[00:18.60]we could drive till the road runs out'
  ].join('\n')
  const track = { id: 'demo', title: 'Demo Song', artist: 'Lyriq', album: 'Demo', durationMs: 24000 }
  sysNow = { track, playing: true, positionMs: 0, at: Date.now(), app: 'Demo' }
  ;(lyricsService as any).get = async () => (await import('@shared/lrc')).parseLrc(lrc, 'demo', 24000)
  winMedia.available = false
}

// ───────────────────────────── boot ─────────────────────────────

app.on('second-instance', showMain)
app.on('before-quit', () => {
  quitting = true
  winMedia?.stop()
})
app.on('window-all-closed', () => {
  /* keep running in tray */
})

app.whenReady().then(() => {
  settingsStore = new JsonStore<Settings>('settings.json', DEFAULT_SETTINGS)
  if (!STYLE_LIST.some((s) => s.id === settingsStore.data.style)) settingsStore.data.style = DEFAULT_SETTINGS.style
  spotify = new Spotify()
  spotify.onChange = () => broadcast()
  winMedia = new WinMedia()
  lyricsService = new LyricsService()

  registerIpc()
  winMedia.onUpdate = (np) => {
    const prev = sysNow
    sysNow = np
    // A play/pause or skip seen by Windows → ask Spotify right away.
    if (spotify.connected && (prev?.playing !== np?.playing || prev?.track?.id !== np?.track?.id)) pollSpotify()
    choosePlayback()
  }
  winMedia.start()
  if (process.env.LYRIQ_DEMO === '1') setTimeout(choosePlayback, 500)

  // Dev aid: LYRIQ_DEMO=1 simulates a playing song so overlays can be checked without Spotify.
  if (process.env.LYRIQ_DEMO === '1') startDemo()

  const hidden = process.argv.includes('--hidden')
  if (!hidden) createMainWindow()
  createTray()
  syncOverlays()
  pollSpotify()

  screen.on('display-added', () => {
    syncOverlays()
    broadcast()
  })
  screen.on('display-removed', () => {
    syncOverlays()
    broadcast()
  })
  screen.on('display-metrics-changed', () => syncOverlays())
  broadcast()
})
