import { Fragment, useEffect, useMemo, useState } from 'react'
import { useTracePlayer } from './player'
import TraceControls from './TraceControls'
import { SEV_COLOR } from '../theme/palette'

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

function Matrix({ st, rows, cols, starsSet }: { st: any; rows: string[]; cols: any[]; starsSet: Set<string> }) {
  const n = st.matrix.length
  return (
    <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `52px repeat(${n}, 40px)` }}>
      <div />
      {cols.map((c: any, j: number) => (
        <div key={j} className="flex flex-col items-center leading-none pb-0.5">
          <span className="hud text-[7.5px]" style={{ color: c.level ? SEV_COLOR[c.level] : '#56657A' }}>
            {c.level || '·'}
          </span>
          <span className="tnum text-[7px] text-faint">{c.id}</span>
        </div>
      ))}
      {st.matrix.map((row: number[], i: number) => (
        <Fragment key={i}>
          <div className="tnum text-[9px] text-muted flex items-center justify-end pr-1.5">{rows[i] || '·'}</div>
          {row.map((v: number, j: number) => {
            const starred = starsSet.has(key(i, j))
            const covered = st.rcov?.[i] || st.ccov?.[j]
            const zero = Math.abs(v) < 0.5
            const primed = st.primed && st.primed[0] === i && st.primed[1] === j
            return (
              <div
                key={key(i, j)}
                className="h-[40px] grid place-items-center text-[11px] tnum rounded-[3px] relative transition-all"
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
          })}
        </Fragment>
      ))}
    </div>
  )
}

function Tree({ tree }: { tree: any }) {
  const { list } = tree
  if (!list.length) return <div className="text-faint text-[11px] hud">building tree…</div>
  const SPX = 26
  const SPY = 56
  const maxLevel = Math.max(...list.map((d: any) => d.level))
  const widths: Record<number, number> = {}
  list.forEach((d: any) => (widths[d.level] = Math.max(widths[d.level] || 0, d.ord + 1)))
  const maxW = Math.max(...Object.values(widths))
  const W = Math.max(340, maxW * SPX + 50)
  const H = (maxLevel + 1) * SPY + 26
  const pos = (d: any) => ({ x: W / 2 + (d.ord - (widths[d.level] - 1) / 2) * SPX, y: 20 + d.level * SPY })
  const byId = new Map(list.map((d: any) => [d.id, d]))
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ maxHeight: 360 }}>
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
            <circle cx={p.x} cy={p.y} r={d.state === 'incumbent' ? 6 : 4.5} fill={`${c}22`} stroke={c} strokeWidth={1.3} />
          </g>
        )
      })}
    </svg>
  )
}

export default function AssignmentScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/assignment').then((r) => r.json()).then(setD).catch(() => {})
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

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-4 py-2 border-b border-hair flex items-center gap-3">
        <span className="hud text-[10px] tracking-[0.16em] text-muted">UNIT → CALL ASSIGNMENT</span>
        <span
          className="hud text-[8px] px-1.5 py-0.5 rounded-sm"
          style={{
            color: d.live ? '#34D399' : '#FFC93C',
            background: d.live ? '#34D39915' : '#FFC93C15',
            border: `1px solid ${d.live ? '#34D39955' : '#FFC93C55'}`,
          }}
        >
          {d.live ? '● LIVE — PENDING CALLS NOW' : '◔ MOST RECENT DECISION'}
        </span>
        <span className="text-[9px] text-faint ml-auto">cost = (top survival value − this unit's value); minimise ⇒ maximise lives</span>
      </div>
      <div className="flex-1 grid grid-cols-2 overflow-hidden">
        <div className="flex flex-col items-center justify-center gap-4 border-r border-hair p-4">
          <div className="text-center">
            <div className="hud text-[12px] tracking-[0.14em] text-optimal">HUNGARIAN · KUHN–MUNKRES · O(n³)</div>
            <div className="text-[10px] text-faint mt-0.5">cost-matrix reduction · phase <span className="text-muted">{st.phase}</span></div>
          </div>
          <Matrix st={st} rows={d.rows} cols={d.cols} starsSet={starsSet} />
          <div className="text-[10px] tnum text-muted">◻ starred zero = the chosen assignment · optimal cost <span className="text-optimal">{d.optimal}</span></div>
        </div>
        <div className="flex flex-col items-center justify-start gap-2 p-4 overflow-auto">
          <div className="text-center">
            <div className="hud text-[12px] tracking-[0.14em] text-delta">BRANCH & BOUND</div>
            <div className="text-[10px] text-faint mt-0.5">
              search tree · nodes explored <span className="text-delta tnum">{tree.list.length}</span> / {d.bnb.nodes}
            </div>
          </div>
          <Tree tree={tree} />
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
