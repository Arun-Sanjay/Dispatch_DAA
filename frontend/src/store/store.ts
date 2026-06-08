import { create } from 'zustand'
import type { Engine, InitMessage, StateMessage } from '../types'

interface DPStore {
  connected: boolean
  init: InitMessage | null
  state: StateMessage | null
  stateWall: number // performance.now() when the latest state arrived
  eventSeq: number // increments per state message (for event consumers)
  engine: Engine
  speed: number
  paused: boolean
  booted: boolean
  soundOn: boolean
  scope: string | null
  toast: { text: string; tone: string } | null
  caption: { title: string; sub: string } | null
  placeMode: boolean
  placeLevel: number
  demoRunning: boolean
  ambient: boolean
  pinnedCall: string | null
  collapsed: { triage: boolean; fleet: boolean; decision: boolean }
  ws: WebSocket | null

  connect: () => void
  send: (cmd: Record<string, unknown>) => void
  setEngine: (e: Engine) => void
  setSpeed: (v: number) => void
  trigger: (s: string) => void
  togglePause: () => void
  reset: () => void
  setScope: (s: string | null) => void
  toggleSound: () => void
  finishBoot: () => void
  flash: (text: string, tone?: string) => void
  spawn: (lon: number, lat: number, level: number, kind?: number) => void
  calm: () => void
  setAmbient: (on: boolean) => void
  setPlaceMode: (b: boolean) => void
  setPlaceLevel: (n: number) => void
  setCaption: (c: { title: string; sub: string } | null) => void
  setPinned: (id: string | null) => void
  toggleCollapsed: (k: 'triage' | 'fleet' | 'decision') => void
  runDemo: () => void
}

export const useStore = create<DPStore>((set, get) => ({
  connected: false,
  init: null,
  state: null,
  stateWall: 0,
  eventSeq: 0,
  engine: 'optimal',
  speed: 8,
  paused: false,
  booted: false,
  soundOn: false,
  scope: null,
  toast: null,
  caption: null,
  placeMode: false,
  placeLevel: 0,
  demoRunning: false,
  ambient: true,
  pinnedCall: null,
  collapsed: { triage: false, fleet: false, decision: false },
  ws: null,

  connect: () => {
    if (get().ws) return
    const proto = location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${proto}://${location.host}/ws`
    const open = () => {
      const ws = new WebSocket(url)
      set({ ws })
      ws.onopen = () => {
        const s = get()
        set({ connected: true })
        // sync the backend to our control state — also unfreezes a stale-paused sim
        ws.send(JSON.stringify({ cmd: s.paused ? 'pause' : 'play' }))
        ws.send(JSON.stringify({ cmd: 'ambient', on: s.ambient }))
      }
      ws.onclose = () => {
        set({ connected: false, ws: null })
        setTimeout(open, 1200)
      }
      ws.onerror = () => ws.close()
      ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data)
        if (msg.type === 'init') {
          set({ init: msg as InitMessage })
        } else if (msg.type === 'state') {
          const s = msg as StateMessage
          set((st) => ({
            state: s,
            stateWall: performance.now(),
            eventSeq: st.eventSeq + 1,
            engine: s.engine,
            speed: s.speed,
            paused: s.paused ?? st.paused, // reflect backend run-state (so a paused sim is visible/recoverable)
          }))
        }
      }
    }
    open()
  },

  send: (cmd) => {
    const ws = get().ws
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(cmd))
  },
  setEngine: (e) => {
    set({ engine: e })
    get().send({ cmd: 'select', engine: e })
  },
  setSpeed: (v) => {
    set({ speed: v })
    get().send({ cmd: 'speed', value: v })
  },
  trigger: (s) => get().send({ cmd: 'trigger', scenario: s }),
  togglePause: () => {
    const p = !get().paused
    set({ paused: p })
    get().send({ cmd: p ? 'pause' : 'play' })
  },
  reset: () => {
    set({ ambient: true })
    get().send({ cmd: 'reset' })
  },
  setScope: (s) => set({ scope: s }),
  toggleSound: () => set({ soundOn: !get().soundOn }),
  finishBoot: () => set({ booted: true }),
  flash: (text, tone = 'optimal') => {
    set({ toast: { text, tone } })
    setTimeout(() => {
      if (get().toast?.text === text) set({ toast: null })
    }, 2600)
  },
  spawn: (lon, lat, level, kind = 0) => get().send({ cmd: 'spawn', lon, lat, level, kind }),
  calm: () => {
    set({ ambient: false })
    get().send({ cmd: 'calm' })
  },
  setAmbient: (on) => {
    set({ ambient: on })
    get().send({ cmd: 'ambient', on })
  },
  setPlaceMode: (b) => set({ placeMode: b }),
  setPlaceLevel: (n) => set({ placeLevel: n }),
  setCaption: (c) => set({ caption: c }),
  setPinned: (id) => set({ pinnedCall: id }),
  toggleCollapsed: (k) => set((s) => ({ collapsed: { ...s.collapsed, [k]: !s.collapsed[k] } })),
  runDemo: () => {
    const s = get()
    if (s.demoRunning || !s.init) return
    const [lat, lon] = s.init.center
    const at = (dlat: number, dlon: number): [number, number] => [lon + dlon, lat + dlat]
    set({ demoRunning: true, placeMode: false, scope: null, ambient: false })
    if (s.paused) s.togglePause()
    s.send({ cmd: 'reset', seed: 7 })               // fresh, reproducible sim → metrics 0–0
    setTimeout(() => s.send({ cmd: 'calm' }), 300)  // stop ambient on the new engine
    s.setSpeed(3)
    const cap = (title: string, sub: string) => set({ caption: { title, sub } })
    const spawnAt = (dlat: number, dlon: number, level: number) => {
      const [lo, la] = at(dlat, dlon)
      s.spawn(lo, la, level)
    }
    const steps: Array<[number, () => void]> = [
      [700, () => cap('A QUIET SHIFT', 'Six stations, fourteen units. Calls arrive one at a time — watch how each is handled before the storm hits.')],
      [3600, () => { cap('CALL 1 — minor injury · ALPHA', 'Low acuity. The optimiser sends a basic ambulance and keeps the scarce ALS units free for what is coming.'); spawnAt(0.004, 0.006, 4) }],
      [7200, () => { cap('CALL 2 — cardiac arrest · ECHO', 'Survival falls ~10%/min. The nearest ALS is sent at once — the dispatch line shows it racing in.'); spawnAt(-0.005, 0.009, 0) }],
      [10800, () => { cap('CALL 3 — major trauma · DELTA', 'Two criticals now compete for limited ALS capacity. This is the decision that costs — or saves — a life.'); spawnAt(0.007, -0.006, 1) }],
      [14400, () => { cap('MASS-CASUALTY SURGE', 'A wave of calls floods the city. Optimal reserves ALS for the cardiac arrests; naïve sends whatever is nearest — and burns ALS on minor calls. Fast-forwarding the response…'); s.send({ cmd: 'load', rate: 5, seconds: 280 }); s.trigger('pileup'); s.setSpeed(22) }],
      [30000, () => cap('OPTIMAL PULLS AHEAD', 'Watch the counters below: the optimal engine saves materially more lives — hardest exactly when the system is most stressed.')],
      [40000, () => { cap("THAT'S THE IDEA", 'Open ◇ SCOPE to see the algorithms behind each call, ⊕ PLACE CALL to build your own scenario, or ↺ for a fresh shift.'); s.setSpeed(4) }],
      [46000, () => set({ caption: null, demoRunning: false })],
    ]
    steps.forEach(([ms, fn]) => setTimeout(fn, ms))
  },
}))
