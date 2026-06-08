import { useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'

const INF = Infinity

export default function FloydScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/floyd?n=7').then((r) => r.json()).then(setD).catch(() => {})
  }, [])

  const trace = d?.trace ?? []
  const { i, setI, playing, setPlaying } = useTracePlayer(trace.length, 120)

  const { mat, k, cur } = useMemo(() => {
    if (!d) return { mat: [], k: -1, cur: null as any }
    const n = d.n
    const m: number[][] = Array.from({ length: n }, (_, a) =>
      Array.from({ length: n }, (_, b) => (a === b ? 0 : INF)),
    )
    d.edges.forEach(([a, b, w]: number[]) => {
      if (w < m[a][b]) m[a][b] = w
    })
    let curK = -1
    let cur: any = null
    for (let s = 0; s < Math.min(i, trace.length); s++) {
      const e = trace[s]
      if (e.kind === 'k_round') curK = e.k
      if (e.kind === 'update') {
        m[e.i][e.j] = e.new_dist
        cur = [e.i, e.j]
      }
    }
    return { mat: m, k: curK, cur }
  }, [d, i])

  if (!d) return <div className="flex-1 grid place-items-center text-faint hud text-[12px]">RELAXING ALL PAIRS…</div>

  const n = d.n
  const C = 200
  const node = (idx: number) => ({ x: 110 + 80 * d.coords[idx][0], y: 110 + 80 * d.coords[idx][1] })

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 grid grid-cols-[260px_1fr] overflow-hidden">
        {/* graph */}
        <div className="border-r border-hair p-4 flex flex-col">
          <div className="hud text-[11px] tracking-[0.14em] text-bravo mb-1">FLOYD–WARSHALL · DP</div>
          <div className="text-[10px] text-faint mb-2">all-pairs shortest paths · O(V³)</div>
          <svg width="100%" viewBox="0 0 220 220" className="flex-1">
            {d.edges.map(([a, b]: number[], idx: number) => {
              const p = node(a)
              const q = node(b)
              return <line key={idx} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#1F2A38" strokeWidth={1} />
            })}
            {Array.from({ length: n }, (_, idx) => {
              const p = node(idx)
              const active = idx === k
              return (
                <g key={idx}>
                  <circle cx={p.x} cy={p.y} r={active ? 10 : 7} fill={active ? '#38BDF833' : '#161d28'} stroke={active ? '#38BDF8' : '#56657A'} strokeWidth={1.5} />
                  <text x={p.x} y={p.y + 3} fontSize={8} fill="#E6EDF3" textAnchor="middle" fontFamily="JetBrains Mono">{idx}</text>
                </g>
              )
            })}
          </svg>
          <div className="text-[10px] tnum text-bravo mt-2">
            pivot k = <span className="text-ink">{k < 0 ? '—' : k}</span> · allow paths through {'{0…' + Math.max(0, k) + '}'}
          </div>
        </div>

        {/* matrix */}
        <div className="p-4 grid place-items-center overflow-auto">
          <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `28px repeat(${n}, 38px)` }}>
            <div />
            {Array.from({ length: n }, (_, j) => (
              <div key={j} className={`text-center tnum text-[9px] ${j === k ? 'text-bravo' : 'text-faint'}`}>{j}</div>
            ))}
            {mat.map((row, ri) => (
              <Row key={ri} ri={ri} row={row} k={k} cur={cur} />
            ))}
          </div>
        </div>
      </div>
      <TraceControls i={i} setI={setI} len={trace.length} playing={playing} setPlaying={setPlaying} />
    </div>
  )
}

function Row({ ri, row, k, cur }: any) {
  return (
    <>
      <div className={`tnum text-[9px] grid place-items-center ${ri === k ? 'text-bravo' : 'text-faint'}`}>{ri}</div>
      {row.map((v: number, ci: number) => {
        const onK = ri === k || ci === k
        const isCur = cur && cur[0] === ri && cur[1] === ci
        return (
          <div
            key={ci}
            className="h-[36px] grid place-items-center text-[11px] tnum rounded-[3px] transition-all"
            style={{
              background: isCur ? '#34D39933' : onK ? '#38BDF814' : ri === ci ? '#0d121a' : '#161d28',
              border: `1px solid ${isCur ? '#34D399' : onK ? '#38BDF855' : '#1F2A38'}`,
              color: v === INF ? '#2a3340' : '#E6EDF3',
            }}
          >
            {v === INF ? '∞' : Math.round(v)}
          </div>
        )
      })}
    </>
  )
}
