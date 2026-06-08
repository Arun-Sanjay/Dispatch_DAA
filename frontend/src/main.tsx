import { createRoot } from 'react-dom/client'
import App from './App'
import './theme/index.css'
import '@xyflow/react/dist/style.css'
import 'maplibre-gl/dist/maplibre-gl.css'

// No StrictMode: the map + WebSocket do imperative one-time setup that the
// double-invoke of StrictMode would needlessly tear down and rebuild.
createRoot(document.getElementById('root')!).render(<App />)
