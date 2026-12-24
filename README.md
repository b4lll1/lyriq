# Lyriq

Word-by-word synced lyrics that float over your desktop. Ten animated styles, Spotify login, album-cover colours, and a click-through overlay so you can keep working underneath.

![Three of the lyric styles: Ship, Constellation and Codestyle](assets/demo.gif)

<sub>Demo lyrics written for the app. Lyrics for real songs come from [LRCLIB](https://lrclib.net).</sub>

![Lyriq main window with the style gallery](assets/main-window.png)

**Built with** Electron, React and TypeScript, for Windows.

## Run it (Windows)

1. Install **Node.js 20 or newer** from https://nodejs.org (the LTS installer is fine).
2. Open this folder in a terminal (in File Explorer, right-click the folder, then **Open in Terminal**) and run:
   ```
   npm install
   npm run dev
   ```
   Or double-click `Start Lyriq.bat`. It does the same thing.
3. To build a real installer (`dist\Lyriq-Setup-1.0.0.exe`):
   ```
   npm run dist
   ```

## Connect Spotify (one time, about 2 minutes)

1. Go to https://developer.spotify.com/dashboard and log in.
2. Click **Create app**. Use any name. Under **Redirect URIs**, add exactly:
   ```
   http://127.0.0.1:8898/callback
   ```
   Tick **Web API**, then save.
3. Open the app's **Settings** and copy the **Client ID**.
4. In Lyriq, click the music-note button (top right), paste the Client ID, and press **Connect Spotify**. Your browser opens. Approve, and you're done.

Notes:
- Spotify requires the app owner to have **Premium** for developer apps (their 2026 rules). If someone else will use your app, add their Spotify email under **User Management** in the dashboard (up to 5 people).
- Even without Spotify connected, Lyriq follows Windows media controls (Spotify, Apple Music, browsers) as a backup. Album-colour matching needs the Spotify connection.

## How it works

| Piece | What it does |
|---|---|
| `src/main/spotify.ts` | PKCE login (no client secret), polls *currently playing* about once a second, compensates for network latency |
| `src/main/winmedia.ts` | Reads Windows' media session through a background PowerShell process (backup source, instant pause and skip) |
| `src/main/lyrics.ts` | Fetches from LRCLIB. Uses true word timings when LRCLIB has them, otherwise line timings with per-word estimates. Caches every song on disk |
| `src/shared/lrc.ts` | LRC / enhanced-LRC parser and syllable-weighted word-timing estimator |
| `src/main/colors.ts` | Pulls a vivid highlight and a soft secondary colour from the album cover |
| `src/main/index.ts` | Windows (main and one overlay per display), tray menu, keep-awake, settings, IPC |
| `src/renderer/src/styles/*` | The 10 styles: Ship, Fisheye, Visual, Fisheye Visual, Codestyle, Codestyle Visual, Branches, Web, Constellation, Native Design |

Settings, lyrics cache and the encrypted Spotify token live in `%APPDATA%\lyriq`.

## Tips

- **Fullscreen mode:** press **F** in the main window, click the expand button, or pick *Fullscreen lyrics* from the tray. You get lyrics on a blurred album-art, gradient or black background, with no transparency. In fullscreen: **Esc** exits, **←/→** switches style, **B** switches background, **F** toggles fullscreen/windowed. The desktop overlay pauses while it's open.

- **Timing nudge:** if lyrics run early or late, use the music-note panel to shift them. The shift resets on the next song.
- **Tray:** pin styles with the pin button to switch them from the tray menu mid-song.
- **Overlay hidden?** Lyrics only draw while music plays, and hide while Lyriq's own window is in front (you can turn that off under Screen).
- **Preview without Spotify:** run `set LYRIQ_DEMO=1 && npm run dev` to simulate a playing song.

---

Designed and built by [M. Umer Aamir](https://github.com/b4lll1).
