import { useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'

function key(i: number, j: number) {
  return `${i},${j}`
}

function munkresState(trace: any[], upto: number, cost: number[][]) {
  let matrix = cost.map((r) => r.slice())
  let rcov: boolean[] = []
  let ccov: boolean[] = []
  let stars: number[][] = []
  let primed: number[] | null = null
  let phase = 'reduce'
  for (let k = 0; k < Math.min(upto, trace.length); k++) {
    const e = trace[k]
    if (e.matrix) matrix = e.matrix
    if (e.kind === 'cover') {
      rcov = e.rcov
      ccov = e.ccov
      stars = e.stars || stars
    }
    if (e.kind === 'augment') {
      stars = e.stars || stars
      primed = null
    }
    if (e.kind === 'prime_cover') primed = [e.row, e.col]
    phase = e.kind
  }
  return { matrix, rcov, ccov, stars, primed, phase }
}

function bnbTree(trace: any[], upto: number) {
  const nodes = new Map<number, any>()
  const perLevel: Record<number, number> = {}
  for (let k = 0; k < Math.min(upto, trace.length); k++) {
    const e = trace[k]
    if (e.kind === 'node' && !nodes.has(e.id)) {
      const ord = perLevel[e.level] = (perLevel[e.level] || 0) + 1
      nodes.set(e.id, { id: e.id, parent: e.parent, level: e.level, bound: e.bound, ord: ord - 1, state: 'active' })
    }
    if (e.kind === 'prune') nodes.get(e.id) && (nodes.get(e.id).state = 'pruned')
    if (e.kind === 'incumbent') nodes.get(e.id) && (nodes.get(e.id).state = 'incumbent')
  }
  return { list: [...nodes.values()], perLevel }
}

const STATE_COLOR: Record<string, string> = { active: '#38BDF8', pruned: '#FF2D3B', incumbent: '#34D399' }

function Matrix({ st, n, starsSet }: { st: any; n: number; starsSet: Set<string> }) {
  return (
    <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${n}, 38px)` }}>
      {st.matrix.map((row: number[], i: number) =>
        row.map((v: number, j: number) => {
          const starred = starsSet.has(key(i, j))
          const covered = st.rcov?.[i] || st.ccov?.[j]
          const zero = Math.abs(v) < 0.5
          const primed = st.primed && st.primed[0] === i && st.primed[1] === j
          return (
            <div
              key={key(i, j)}
              className="h-[38px] grid place-items-center text-[12px] tnum rounded-[3px] relative transition-all"
              style={{
                background: starred ? '#2DD4BF22' : covered ? '#0a0e14' : '#161d28',
                border: starred ? '1.5px solid #2DD4BF' : zero ? '1px solid #38BDF855' : '1px solid #1F2A38',
                color: starred ? '#2DD4BF' : zero ? '#E6EDF3' : '#8B98A9',
                opacity: covered && !starred ? 0.45 : 1,
              }}
            >
              {Math.round(v)}
              {primed && <span className="absolute top-0.5 right-1 text-[8px] text-delta">′</span>}
            </div>
          )
        }),
      )}
    </div>
  )
}

function Tree({ tree, total }: { tree: any; total: number }) {
  const { list } = tree
  if (!list.length) return <div className="text-faint text-[11px] hud">building tree…</div>
  const SPX = 30
  const SPY = 62
  const maxLevel = Math.max(...list.map((d: any) => d.level))
  const widths: Record<number, number> = {}
  list.forEach((d: any) => (widths[d.level] = Math.max(widths[d.level] || 0, d.ord + 1)))
  const maxW = Math.max(...Object.values(widths))
  const W = Math.max(360, maxW * SPX + 60)
  const H = (maxLevel + 1) * SPY + 30
  const pos = (d: any) => ({
    x: W / 2 + (d.ord - (widths[d.level] - 1) / 2) * SPX,
    y: 24 + d.level * SPY,
  })
  const byId = new Map(list.map((d: any) => [d.id, d]))
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ maxHeight: 380 }}>
      {list.map((d: any) => {
        const p = byId.get(d.parent)
        if (!p) return null
        const a = pos(p)
        const b = pos(d)
        return <line key={`e${d.id}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1F2A38" strokeWidth={1} />
      })}
      {list.map((d: any) => {
        const p = pos(d)
        const c = STATE_COLOR[d.state]
        return (
          <g key={d.id} opacity={d.state === 'pruned' ? 0.5 : 1}>
            <circle cx={p.x} cy={p.y} r={d.state === 'incumbent' ? 7 : 5.5} fill={`${c}22`} stroke={c} strokeWidth={1.4} />
            <text x={p.x} y={p.y - 9} fontSize={7} fill="#56657A" textAnchor="middle" fontFamily="JetBrains Mono">
              {Math.round(d.bound)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export default function AssignmentScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/assignment?n=5').then((r) => r.json()).then(setD).catch(() => {})
  }, [])

  const hungLen = d?.hungarian.trace.length ?? 0
  const bnbLen = d?.bnb.trace.length ?? 0
  const maxLen = Math.max(hungLen, bnbLen)
  const { i, setI, playing, setPlaying } = useTracePlayer(maxLen, 320)

  const st = useMemo(
    () => (d ? munkresState(d.hungarian.trace, Math.min(i, hungLen), d.cost) : null),
    [d, i, hungLen],
  )
  const tree = useMemo(() => (d ? bnbTree(d.bnb.trace, Math.min(i, bnbLen)) : null), [d, i, bnbLen])
  const starsSet = useMemo(() => new Set((st?.stars || []).map((s: number[]) => key(s[0], s[1]))), [st])

  if (!d || !st || !tree)
    return <div className="flex-1 grid place-items-center text-faint hud tracking-widest text-[12px]">SOLVING…</div>

  const nodesExplored = tree.list.length

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 grid grid-cols-2 overflow-hidden">
        {/* Hungarian */}
        <div className="flex flex-col items-center justify-center gap-4 border-r border-hair p-4">
          <div className="text-center">
            <div className="hud text-[12px] tracking-[0.14em] text-optimal">HUNGARIAN · KUHN–MUNKRES</div>
            <div className="text-[10px] text-faint mt-0.5">
              cost-matrix reduction · O(n³) · phase <span className="text-muted">{st.phase}</span>
            </div>
          </div>
          <Matrix st={st} n={d.n} starsSet={starsSet} />
          <div className="text-[10px] tnum text-muted">
            optimal cost <span className="text-optimal">{d.optimal}</span> · ◻ starred zero = assignment
          </div>
        </div>
        {/* B&B */}
        <div className="flex flex-col items-center justify-start gap-3 p-4 overflow-auto">
          <div className="text-center">
            <div className="hud text-[12px] tracking-[0.14em] text-delta">BRANCH & BOUND</div>
            <div className="text-[10px] text-faint mt-0.5">
              search tree · nodes explored <span className="text-delta tnum">{nodesExplored}</span> / {d.bnb.nodes}
            </div>
          </div>
          <Tree tree={tree} total={d.bnb.total} />
          <div className="flex gap-3 text-[9px] hud">
            <span className="text-bravo">● ACTIVE</span>
            <span className="text-alpha">● INCUMBENT</span>
            <span className="text-echo">● PRUNED</span>
          </div>
        </div>
      </div>
      <TraceControls i={i} setI={setI} len={maxLen} playing={playing} setPlaying={setPlaying} />
    </div>
  )
}
