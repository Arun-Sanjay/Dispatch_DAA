import { useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'
import { SEV_COLOR } from '../theme/palette'

function Stat({ l, v }: { l: string; v: string }) {
  return (
    <div className="flex flex-col leading-none gap-0.5">
      <span className="text-[8px] hud tracking-[0.16em] text-faint">{l}</span>
      <span className="tnum text-[13px] text-ink">{v}</span>
    </div>
  )
}

export default function DijkstraScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/dijkstra').then((r) => r.json()).then(setD).catch(() => {})
  }, [])

  const settled = d?.settled ?? []
  const CHUNKS = Math.min(120, settled.length || 1)
  const { i, setI, playing, setPlaying } = useTracePlayer(CHUNKS, 70)

  const bbox = useMemo(() => {
    if (!d) return null
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity
    const consider = (x: number, y: number) => {
      minx = Math.min(minx, x); maxx = Math.max(maxx, x)
      miny = Math.min(miny, y); maxy = Math.max(maxy, y)
    }
    settled.forEach((s: any) => consider(s.lon, s.lat))
    d.path.forEach((p: number[]) => consider(p[0], p[1]))
    consider(d.src.lon, d.src.lat)
    consider(d.dst.lon, d.dst.lat)
    return { minx, miny, maxx, maxy }
  }, [d])

  if (!d || !bbox)
    return <div className="flex-1 grid place-items-center text-faint hud text-[12px]">EXPANDING WAVEFRONT…</div>

  const W = 560, H = 520, pad = 28
  const sx = (x: number) => pad + ((x - bbox.minx) / (bbox.maxx - bbox.minx || 1)) * (W - 2 * pad)
  const sy = (y: number) => H - pad - ((y - bbox.miny) / (bbox.maxy - bbox.miny || 1)) * (H - 2 * pad)
  const reveal = Math.floor((i / CHUNKS) * settled.length)
  const shown = settled.slice(0, reveal)
  const done = i >= CHUNKS
  const revealReal = Math.floor((i / CHUNKS) * d.settled_count)

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 grid grid-cols-[1fr_220px] overflow-hidden">
        <div className="grid place-items-center p-4">
          <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ maxHeight: 520 }}>
            {shown.map((s: any, idx: number) => {
              const recent = idx > reveal - 45
              return (
                <circle
                  key={idx}
                  cx={sx(s.lon)}
                  cy={sy(s.lat)}
                  r={recent ? 2.6 : 1.7}
                  fill={recent ? '#7CF5E6' : '#1f6f68'}
                  opacity={recent ? 1 : 0.55}
                />
              )
            })}
            {done && (
              <polyline
                points={d.path.map((p: number[]) => `${sx(p[0])},${sy(p[1])}`).join(' ')}
                fill="none"
                stroke="#FFC93C"
                strokeWidth={2.4}
                strokeLinejoin="round"
                strokeLinecap="round"
                style={{ filter: 'drop-shadow(0 0 4px #FFC93C)' }}
              />
            )}
            <circle cx={sx(d.src.lon)} cy={sy(d.src.lat)} r={6} fill="#2DD4BF" stroke="#0A0E14" strokeWidth={1.6} />
            <circle cx={sx(d.dst.lon)} cy={sy(d.dst.lat)} r={6} fill="#FF2D3B" stroke="#0A0E14" strokeWidth={1.6} className="dp-pulse" />
          </svg>
        </div>
        <div className="border-l border-hair p-4 flex flex-col gap-3">
          <div>
            <div className="hud text-[11px] tracking-[0.14em] text-optimal">DIJKSTRA · GREEDY SSSP</div>
            {d.meta?.unit ? (
              <div className="mt-1.5 flex items-center gap-1.5 text-[10px] tnum">
                <span className="text-optimal">{d.meta.unit}</span>
                <span className="text-faint">→</span>
                <span style={{ color: SEV_COLOR[d.meta.level] || '#E6EDF3' }}>{d.meta.level}</span>
                <span className="text-muted">{d.meta.call}</span>
                <span
                  className="hud text-[7px] px-1 py-0.5 rounded-sm ml-auto"
                  style={{ color: '#34D399', background: '#34D39915', border: '1px solid #34D39955' }}
                >
                  ● THIS DISPATCH
                </span>
              </div>
            ) : (
              <div className="mt-1.5 text-[9px] hud text-charlie">◔ SAMPLE ROUTE — no live dispatch yet</div>
            )}
            <div className="text-[10px] text-faint mt-2">
              The exact route the chosen unit drives — an expanding wavefront of settled nodes on the real
              Bengaluru road graph. O((V+E)·log V) with a hand-written binary heap.
            </div>
          </div>
          <Stat l="NODES SETTLED" v={`${revealReal} / ${d.settled_count}`} />
          <Stat l="UNIT → CALL TIME" v={`${Math.round(d.path_seconds)} s`} />
          <Stat l="SHORTEST-PATH NODES" v={`${d.path.length}`} />
          <div className="mt-2 flex flex-col gap-1.5 text-[9px] hud">
            <span className="text-optimal">● SOURCE · unit</span>
            <span className="text-echo">● TARGET · call</span>
            <span className="text-charlie">▬ shortest path</span>
          </div>
        </div>
      </div>
      <TraceControls i={i} setI={setI} len={CHUNKS} playing={playing} setPlaying={setPlaying} />
    </div>
  )
}
