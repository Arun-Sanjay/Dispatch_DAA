import { motion } from 'motion/react'
import { useStore } from '../store/store'
import AssignmentScope from './AssignmentScope'
import ComplexityScope from './ComplexityScope'
import DijkstraScope from './DijkstraScope'
import KnapsackScope from './KnapsackScope'
import FloydScope from './FloydScope'

const TABS = [
  ['assignment', 'ASSIGNMENT'],
  ['dijkstra', 'DIJKSTRA'],
  ['knapsack', 'KNAPSACK'],
  ['floyd', 'FLOYD–WARSHALL'],
  ['complexity', 'COMPLEXITY'],
] as const

function ScopeBody({ scope }: { scope: string | null }) {
  switch (scope) {
    case 'assignment':
      return <AssignmentScope />
    case 'complexity':
      return <ComplexityScope />
    case 'dijkstra':
      return <DijkstraScope />
    case 'knapsack':
      return <KnapsackScope />
    case 'floyd':
      return <FloydScope />
    default:
      return null
  }
}

export default function AlgoScope() {
  const scope = useStore((s) => s.scope)
  const setScope = useStore((s) => s.setScope)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="absolute inset-3 z-20 panel rounded-[5px] flex flex-col overflow-hidden"
      style={{ background: 'rgba(14,19,28,0.94)', backdropFilter: 'blur(3px)' }}
    >
      <div className="flex items-center gap-1 px-3 h-10 border-b border-hair">
        <span className="hud text-[12px] tracking-[0.18em] text-optimal mr-3">◇ ALGORITHM-SCOPE</span>
        {TABS.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setScope(k)}
            className="px-2.5 h-7 text-[10px] hud-tight uppercase rounded-[3px] transition-all"
            style={{
              color: scope === k ? '#0A0E14' : '#8B98A9',
              background: scope === k ? '#2DD4BF' : 'transparent',
            }}
          >
            {label}
          </button>
        ))}
        <div className="flex-1" />
        <button onClick={() => setScope(null)} className="text-muted hover:text-ink px-2 text-sm">
          ✕
        </button>
      </div>
      <ScopeBody scope={scope} />
    </motion.div>
  )
}
