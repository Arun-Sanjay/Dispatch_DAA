import { useEffect, useState } from 'react'
import * as Plot from '@observablehq/plot'
import PlotFigure from '../components/PlotFigure'

const COLORS: Record<string, string> = {
  'Brute force · O(n!)': '#FF2D3B',
  'Branch & bound': '#FF7A1A',
  'Hungarian · O(n³)': '#2DD4BF',
  'Greedy · O(n²·log n)': '#8B98A9',
}

function factorial(n: number): number {
  let f = 1
  for (let k = 2; k <= n; k++) f *= k
  return f
}

export default function ComplexityScope() {
  const [d, setD] = useState<any>(null)
  useEffect(() => {
    fetch('/api/algo/complexity?nmax=9').then((r) => r.json()).then(setD).catch(() => {})
  }, [])

  if (!d)
    return <div className="flex-1 grid place-items-center text-faint hud tracking-widest text-[12px]">RACING SOLVERS…</div>

  const rows: any[] = []
  d.n.forEach((n: number, idx: number) => {
    if (d.brute[idx] != null) rows.push({ n, ms: Math.max(0.0005, d.brute[idx]), solver: 'Brute force · O(n!)' })
    rows.push({ n, ms: Math.max(0.0005, d.bnb[idx]), solver: 'Branch & bound' })
    rows.push({ n, ms: Math.max(0.0005, d.hungarian[idx]), solver: 'Hungarian · O(n³)' })
    rows.push({ n, ms: Math.max(0.0005, d.greedy[idx]), solver: 'Greedy · O(n²·log n)' })
  })
  const counts: any[] = []
  d.n.forEach((n: number, idx: number) => {
    counts.push({ n, v: factorial(n), kind: 'n! search leaves' })
    counts.push({ n, v: Math.max(1, d.bnb_nodes[idx]), kind: 'B&B nodes explored' })
  })

  const runtime: Plot.PlotOptions = {
    width: 560, height: 330, marginLeft: 58, marginBottom: 38, marginTop: 16,
    x: { label: 'n  (units = calls)', tickFormat: 'd', grid: false },
    y: { type: 'log', label: '↑ runtime (ms, log scale)', grid: true },
    color: { domain: Object.keys(COLORS), range: Object.values(COLORS), legend: true },
    marks: [
      Plot.line(rows, { x: 'n', y: 'ms', stroke: 'solver', strokeWidth: 2, curve: 'monotone-x' }),
      Plot.dot(rows, { x: 'n', y: 'ms', fill: 'solver', r: 3.2 }),
    ],
  }
  const nodes: Plot.PlotOptions = {
    width: 560, height: 330, marginLeft: 58, marginBottom: 38, marginTop: 16,
    x: { label: 'n', tickFormat: 'd' },
    y: { type: 'log', label: '↑ search-space size (log)', grid: true },
    color: { domain: ['n! search leaves', 'B&B nodes explored'], range: ['#FF2D3B', '#FF7A1A'], legend: true },
    marks: [
      Plot.line(counts, { x: 'n', y: 'v', stroke: 'kind', strokeWidth: 2, curve: 'monotone-x' }),
      Plot.dot(counts, { x: 'n', y: 'v', fill: 'kind', r: 3.2 }),
    ],
  }

  return (
    <div className="flex-1 overflow-auto p-6">
      <div className="flex items-center gap-2.5 mb-1">
        <span className="hud text-[13px] tracking-[0.14em] text-ink">STATIC SOLVER RACE — runtime vs problem size</span>
        <span
          className="hud text-[8px] px-1.5 py-0.5 rounded-sm"
          style={{ color: '#8B98A9', background: '#8B98A915', border: '1px solid #2A3340' }}
        >
          BENCHMARK · SWEPT n
        </span>
      </div>
      <div className="text-[11px] text-muted mb-4 max-w-[1100px]">
        The other tabs trace one <span className="text-ink">live</span> dispatch instance; this one is a
        scaling study — the same four hand-coded solvers timed on random cost matrices as n grows. Every
        solver finds the optimal unit→call assignment, yet brute force (O(n!)) and branch-and-bound blow up
        while the <span className="text-optimal">Hungarian algorithm stays polynomial</span>. Problem{' '}
        <span className="text-ink">structure</span>, not just size, decides tractability.
      </div>
      <div className="grid grid-cols-2 gap-8 max-w-[1180px]">
        <div className="panel-hi rounded p-3">
          <PlotFigure options={runtime} />
        </div>
        <div className="panel-hi rounded p-3">
          <PlotFigure options={nodes} />
        </div>
      </div>
      <div className="mt-4 text-[11px] text-faint max-w-[1100px]">
        ▸ Branch-and-bound prunes hard — it visits far fewer than the n! brute-force leaves — but the
        tree still grows exponentially. Hungarian sidesteps search entirely with primal–dual potentials.
      </div>
    </div>
  )
}
