import { useStore } from '../store/store'
import { SEVERITY, SEV_COLOR, UNIT_COLOR } from '../theme/palette'

function Corner({ pos }: { pos: string }) {
  const m: Record<string, string> = {
    tl: 'top-2 left-2 border-t border-l',
    tr: 'top-2 right-2 border-t border-r',
    bl: 'bottom-2 left-2 border-b border-l',
    br: 'bottom-2 right-2 border-b border-r',
  }
  return <div className={`absolute w-5 h-5 border-optimal/40 ${m[pos]}`} />
}

const UNITS = ['ALS', 'BLS', 'RAPID', 'FIRE']

function Key({ label, items, colors }: { label: string; items: string[]; colors: Record<string, string> }) {
  return (
    <div className="flex items-center gap-2">
      <span className="hud text-[7px] tracking-wider text-faint w-9">{label}</span>
      {items.map((s) => (
        <span key={s} className="flex items-center gap-1">
          <span className="dot" style={{ background: colors[s], width: 6, height: 6 }} />
          <span className="hud text-[7px] tracking-wide text-muted">{s}</span>
        </span>
      ))}
    </div>
  )
}

export default function MapOverlays() {
  const engine = useStore((s) => s.engine)
  const speed = useStore((s) => s.speed)
  const src = useStore((s) => s.init?.source ?? 'osm')
  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      <Corner pos="tl" />
      <Corner pos="tr" />
      <Corner pos="bl" />
      <Corner pos="br" />

      <div className="absolute top-3 left-5 flex flex-col gap-0.5">
        <span className="hud text-[11px] tracking-[0.22em] text-muted">BENGALURU · CENTRAL SECTOR</span>
        <span className="tnum text-[9px] text-faint">12.9716°N 77.5946°E · LIVE OSM ROAD NET · {src.toUpperCase()}</span>
      </div>

      <div className="absolute top-3 right-5 flex flex-col items-end gap-1.5">
        <span className="hud text-[10px] tracking-[0.18em]" style={{ color: engine === 'optimal' ? '#2DD4BF' : '#9AA6B5' }}>
          VIEW · {engine.toUpperCase()} ENGINE
        </span>
        <span className="tnum text-[9px] text-faint">SIM ×{speed} · 60 FPS</span>
        <div className="mt-1 rounded-[4px] px-2.5 py-1.5 flex flex-col gap-1" style={{ background: 'rgba(12,17,25,0.82)', border: '1px solid #1F2A38' }}>
          <Key label="CALLS" items={[...SEVERITY]} colors={SEV_COLOR} />
          <Key label="UNITS" items={UNITS} colors={UNIT_COLOR} />
        </div>
      </div>
    </div>
  )
}
