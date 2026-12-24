import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/nunito'
import '@fontsource-variable/newsreader'
import '@fontsource/arimo/500.css'
import '@fontsource/arimo/700.css'
import '@fontsource-variable/figtree'
import '@fontsource-variable/jost'
import '@fontsource-variable/bodoni-moda'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/instrument-serif'
import './app.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
