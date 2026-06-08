import { useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'
import { SEV_COLOR } from '../theme/palette'

export default function KnapsackScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/knapsack').then((r) => r.json()).then(setD).catch(() => {})
  }, [])

  const trace = d?.trace ?? []
  const { i, setI, playing, setPlaying } = useTracePlayer(trace.length, 130)

  const { table, cur } = useMemo(() => {
    if (!d) return { table: [], cur: null as any }
    const n = d.labels.length
    const W = d.capacity
    const t: (number | null)[][] = Array.from({ length: n + 1 }, () => Array(W + 1).fill(null))
    for (let r = 0; r <= W; r++) t[0][r] = 0
    let cur: any = null
    for (let k = 0; k < Math.min(i, trace.length); k++) {
      const e = trace[k]
      if (e.kind === 'cell') {
        t[e.i][e.w] = e.value
        cur = [e.i, e.w, e.took]
      }
    }
    return { table: t, cur }
  }, [d, i])

  if (!d) return <div className="flex-1 grid place-items-center text-faint hud text-[12px]">FILLING TABLE…</div>

  const W = d.capacity
  const done = i >= trace.length
  const chosen: number[] = d.chosen

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 grid grid-cols-[260px_1fr] overflow-hidden">
        {/* items */}
        <div className="border-r border-hair p-4 overflow-auto">
          <div className="flex items-center gap-2 mb-1">
            <span className="hud text-[11px] tracking-[0.14em] text-charlie">SURGE TRIAGE · 0/1 KNAPSACK</span>
            <span
              className="hud text-[7px] px-1 py-0.5 rounded-sm"
              style={{
                color: d.live ? '#34D399' : '#FFC93C',
                background: d.live ? '#34D39915' : '#FFC93C15',
                border: `1px solid ${d.live ? '#34D39955' : '#FFC93C55'}`,
              }}
            >
              {d.live ? '● LIVE' : '◔ SAMPLE'}
            </span>
          </div>
          <div className="text-[10px] text-faint mb-3">
            {d.capacity} idle ALS unit{d.capacity === 1 ? '' : 's'} · pick the subset of criticals that maximises lives
          </div>
          {d.labels.map((lab: string, idx: number) => {
            const picked = done && chosen.includes(idx)
            return (
              <div
                key={idx}
                className="flex items-center gap-2 py-1.5 px-2 rounded mb-1 transition-all"
                style={{ background: picked ? '#2DD4BF1A' : 'transparent', border: `1px solid ${picked ? '#2DD4BF55' : '#1F2A38'}` }}
              >
                <span className="dot" style={{ background: SEV_COLOR[lab] }} />
                <span className="hud text-[10px] w-16" style={{ color: SEV_COLOR[lab] }}>{lab}</span>
                <span className="tnum text-[10px] text-faint">{d.weights[idx]}u</span>
                <span className="tnum text-[10px] text-muted ml-auto">+{d.values[idx]}</span>
                {picked && <span className="text-optimal text-[10px]">✓</span>}
              </div>
            )
          })}
          {done && (
            <div className="mt-3 text-[11px] tnum text-optimal">
              optimal lives ≈ {Math.round(d.best)}
            </div>
          )}
        </div>

        {/* DP table */}
        <div className="p-4 overflow-auto flex flex-col items-center justify-center">
          <div className="text-[10px] text-faint mb-3 hud tracking-wider">DP[item][capacity] — bottom-up fill</div>
          <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `40px repeat(${W + 1}, 44px)` }}>
            <div />
            {Array.from({ length: W + 1 }, (_, w) => (
              <div key={w} className="text-center tnum text-[9px] text-faint">cap {w}</div>
            ))}
            {table.map((row, ri) => (
              <Row key={ri} ri={ri} row={row} cur={cur} labels={d.labels} />
            ))}
          </div>
        </div>
      </div>
      <TraceControls i={i} setI={setI} len={trace.length} playing={playing} setPlaying={setPlaying} />
    </div>
  )
}

function Row({ ri, row, cur, labels }: any) {
  return (
    <>
      <div className="tnum text-[9px] text-faint grid place-items-center">
        {ri === 0 ? '∅' : labels[ri - 1].slice(0, 3)}
      </div>
      {row.map((v: number | null, wi: number) => {
        const isCur = cur && cur[0] === ri && cur[1] === wi
        const took = isCur && cur[2]
        return (
          <div
            key={wi}
            className="h-[40px] grid place-items-center text-[12px] tnum rounded-[3px] transition-all"
            style={{
              background: isCur ? (took ? '#2DD4BF33' : '#38BDF822') : v == null ? '#0d121a' : '#161d28',
              border: `1px solid ${isCur ? '#2DD4BF' : '#1F2A38'}`,
              color: v == null ? '#2a3340' : '#E6EDF3',
            }}
          >
            {v == null ? '·' : Math.round(v)}
          </div>
        )
      })}
    </>
  )
}
