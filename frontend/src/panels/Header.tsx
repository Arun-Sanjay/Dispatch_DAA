import { useEffect, useState } from 'react'
import { useStore } from '../store/store'
import { Btn, Divider, StatusDot } from '../components/ui'
import { ENGINE_COLOR } from '../theme/palette'

function WallClock() {
  const [now, setNow] = useState('')
  useEffect(() => {
    const f = () =>
      setNow(
        new Date().toLocaleTimeString('en-GB', { hour12: false }) +
          '.' +
          String(Date.now() % 1000).padStart(3, '0').slice(0, 2),
      )
    f()
    const id = setInterval(f, 60)
    return () => clearInterval(id)
  }, [])
  return <span className="tnum text-[12px] text-muted">{now}</span>
}

function ShiftTimer() {
  const t = useStore((s) => s.state?.t ?? 0)
  const hh = String(Math.floor(t / 3600)).padStart(2, '0')
  const mm = String(Math.floor((t % 3600) / 60)).padStart(2, '0')
  const ss = String(Math.floor(t % 60)).padStart(2, '0')
  return (
    <div className="flex flex-col leading-none">
      <span className="text-[8px] text-faint hud tracking-[0.2em]">SHIFT</span>
      <span className="tnum text-[13px] text-ink">{hh}:{mm}:{ss}</span>
    </div>
  )
}

export default function Header() {
  const engine = useStore((s) => s.engine)
  const setEngine = useStore((s) => s.setEngine)
  const speed = useStore((s) => s.speed)
  const setSpeed = useStore((s) => s.setSpeed)
  const trigger = useStore((s) => s.trigger)
  const paused = useStore((s) => s.paused)
  const togglePause = useStore((s) => s.togglePause)
  const reset = useStore((s) => s.reset)
  const connected = useStore((s) => s.connected)
  const scope = useStore((s) => s.scope)
  const setScope = useStore((s) => s.setScope)
  const soundOn = useStore((s) => s.soundOn)
  const toggleSound = useStore((s) => s.toggleSound)
  const flash = useStore((s) => s.flash)
  const runDemo = useStore((s) => s.runDemo)
  const demoRunning = useStore((s) => s.demoRunning)
  const placeMode = useStore((s) => s.placeMode)
  const setPlaceMode = useStore((s) => s.setPlaceMode)
  const calm = useStore((s) => s.calm)
  const ambient = useStore((s) => s.ambient)
  const setAmbient = useStore((s) => s.setAmbient)

  return (
    <header className="h-14 shrink-0 panel border-x-0 border-t-0 flex items-center gap-3 px-4 relative z-30">
      {/* wordmark */}
      <div className="flex items-center gap-2.5">
        <div className="relative w-5 h-5">
          <div className="absolute inset-0 rotate-45 border border-optimal/70" />
          <div className="absolute inset-1.5 rotate-45 bg-optimal/80 dp-pulse" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="hud text-[15px] font-semibold tracking-[0.16em] text-ink">
            DISPATCH<span className="text-optimal">PULSE</span>
          </span>
          <span className="text-[8px] text-faint hud tracking-[0.34em]">TACTICAL DISPATCH</span>
        </div>
        <span className="flex items-center gap-1 ml-1 text-[9px] hud tracking-widest text-echo">
          <StatusDot color="#FF2D3B" pulse /> LIVE
        </span>
      </div>

      <Divider />
      <WallClock />
      <ShiftTimer />
      <div className="flex items-center gap-1 ml-1">
        {[3, 6, 12].map((s) => (
          <Btn key={s} active={speed === s} onClick={() => setSpeed(s)} title={`${s}× speed`}>
            {s}×
          </Btn>
        ))}
      </div>

      <div className="flex-1" />

      {/* engine selector */}
      <div className="flex items-center gap-1">
        <span className="text-[9px] hud tracking-[0.2em] text-faint mr-1">ENGINE</span>
        <div className="flex border border-hair rounded-[3px] overflow-hidden">
          {(['optimal', 'naive'] as const).map((e) => (
            <button
              key={e}
              onClick={() => setEngine(e)}
              className="px-3 h-8 text-[11px] hud-tight uppercase transition-all"
              style={{
                color: engine === e ? '#0A0E14' : ENGINE_COLOR[e],
                background: engine === e ? ENGINE_COLOR[e] : 'transparent',
              }}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <Divider />

      {/* guided demo + manual setup */}
      <Btn
        tone="accent"
        active={demoRunning}
        onClick={runDemo}
        title="Run a clean narrated sample demo"
        className="!h-9 !px-3 font-semibold"
      >
        ▶ RUN DEMO
      </Btn>
      <Btn
        active={placeMode}
        onClick={() => {
          const entering = !placeMode
          setPlaceMode(entering)
          if (entering) calm() // manual mode: clear + pause ambient so only your calls exist
        }}
        title="Place your own calls — pauses ambient generation for a clean manual scenario"
      >
        ⊕ PLACE CALL
      </Btn>
      <Btn
        active={ambient}
        onClick={() => setAmbient(!ambient)}
        title="Automatic ambient call generation (off = only your placed/triggered calls)"
      >
        {ambient ? '◉ AUTO-CALLS' : '○ MANUAL'}
      </Btn>

      <Divider />
      {/* scenarios */}
      <Btn
        tone="danger"
        onClick={() => { trigger('pileup'); flash('▲ MASS-CASUALTY SURGE — HIGHWAY PILEUP', 'echo') }}
        title="Inject 8 simultaneous calls"
        className="!h-9"
      >
        ⚠ PILEUP
      </Btn>
      <Btn
        tone="danger"
        onClick={() => { trigger('fire'); flash('▲ STRUCTURE FIRE — CASUALTIES REPORTED', 'delta') }}
        title="Inject a building fire + casualties"
      >
        FIRE
      </Btn>
      <Btn onClick={() => { calm(); flash('▸ CLEARED — CLEAN SLATE', 'optimal') }} title="Stop ambient calls and clear pending">
        CLEAR
      </Btn>

      <Divider />
      <Btn active={!!scope} tone="accent" onClick={() => setScope(scope ? null : 'assignment')}>
        ◇ SCOPE
      </Btn>
      <Btn active={soundOn} onClick={toggleSound} title="Toggle sound">
        {soundOn ? '♪ ON' : '♪ OFF'}
      </Btn>
      <Btn active={paused} onClick={togglePause} title={paused ? 'Resume' : 'Hold'}>
        {paused ? '▶' : '❚❚'}
      </Btn>
      <Btn onClick={reset} title="New shift">↺</Btn>
      <span title={connected ? 'Connected' : 'Reconnecting…'}>
        <StatusDot color={connected ? '#34D399' : '#FF2D3B'} pulse={!connected} />
      </span>
    </header>
  )
}
