import { useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'

const INF = Infinity

const code = (name?: string, i?: number) =>
  name ? (name.match(/[A-Za-z]/g) || []).join('').slice(0, 3).toUpperCase() : String(i ?? '')

export default function FloydScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/floyd').then((r) => r.json()).then(setD).catch(() => {})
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
  const node = (idx: number) => ({ x: 110 + 80 * d.coords[idx][0], y: 110 + 80 * d.coords[idx][1] })

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 grid grid-cols-[260px_1fr] overflow-hidden">
        {/* graph */}
        <div className="border-r border-hair p-4 flex flex-col">
          <div className="flex items-center gap-2 mb-1">
            <span className="hud text-[11px] tracking-[0.14em] text-bravo">FLOYD–WARSHALL · DP</span>
            <span
              className="hud text-[7px] px-1 py-0.5 rounded-sm"
              style={{
                color: d.live ? '#34D399' : '#FFC93C',
                background: d.live ? '#34D39915' : '#FFC93C15',
                border: `1px solid ${d.live ? '#34D39955' : '#FFC93C55'}`,
              }}
            >
              {d.live ? '● REAL ROADS' : '◔ SAMPLE'}
            </span>
          </div>
          <div className="text-[10px] text-faint mb-2">
            {d.labels ? 'vertices = the six hospital stations · ' : ''}all-pairs shortest travel-time · minutes · O(V³)
          </div>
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
                  <text x={p.x} y={p.y + 2.6} fontSize={7} fill="#E6EDF3" textAnchor="middle" fontFamily="JetBrains Mono">{idx}</text>
                  {d.labels && (
                    <text x={p.x} y={p.y + 19} fontSize={7} fill={active ? '#38BDF8' : '#8B98A9'} textAnchor="middle" fontFamily="JetBrains Mono">
                      {code(d.labels[idx])}
                    </text>
                  )}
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
          <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `34px repeat(${n}, 40px)` }}>
            <div />
            {Array.from({ length: n }, (_, j) => (
              <div key={j} className={`text-center tnum text-[8px] ${j === k ? 'text-bravo' : 'text-faint'}`}>
                {d.labels ? code(d.labels[j]) : j}
              </div>
            ))}
            {mat.map((row, ri) => (
              <Row key={ri} ri={ri} row={row} k={k} cur={cur} label={d.labels ? code(d.labels[ri]) : ri} />
            ))}
          </div>
        </div>
      </div>
      <TraceControls i={i} setI={setI} len={trace.length} playing={playing} setPlaying={setPlaying} />
    </div>
  )
}

function Row({ ri, row, k, cur, label }: any) {
  return (
    <>
      <div className={`tnum text-[8px] grid place-items-center ${ri === k ? 'text-bravo' : 'text-faint'}`}>{label}</div>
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
