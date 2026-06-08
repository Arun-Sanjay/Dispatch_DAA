import { motion } from 'motion/react'
import { useStore } from '../store/store'
import { CollapseBtn, CollapsedRail, PanelTitle } from '../components/ui'
import { STATUS_COLOR, STATUS_NAME, UNIT_COLOR } from '../theme/palette'
import type { UnitDTO } from '../types'

const EMPTY: UnitDTO[] = []

function UnitRow({ u, onClick }: { u: UnitDTO; onClick: () => void }) {
  const color = UNIT_COLOR[u.type] || '#2DD4BF'
  const sc = STATUS_COLOR[u.status]
  return (
    <motion.div
      layout
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      onClick={onClick}
      className={`flex items-center gap-2.5 px-3 py-1.5 border-b border-hair/50 hover:bg-panelhi/50 ${u.call ? 'cursor-pointer' : ''}`}
    >
      <span
        className="hud text-[9px] px-1.5 py-0.5 rounded-sm shrink-0 w-12 text-center"
        style={{ color, background: `${color}1A`, border: `1px solid ${color}40` }}
      >
        {u.type}
      </span>
      <span className="tnum text-[11px] text-ink w-14 shrink-0">{u.id}</span>
      <span className="flex items-center gap-1.5 flex-1 min-w-0">
        <span className="dot shrink-0" style={{ background: sc, boxShadow: `0 0 5px ${sc}99` }} />
        <span className="hud text-[9px] tracking-wider truncate" style={{ color: sc }}>
          {STATUS_NAME[u.status]}
        </span>
      </span>
      {u.status === 1 && u.eta_s > 0 && (
        <span className="tnum text-[10px] text-charlie shrink-0">
          {Math.floor(u.eta_s / 60)}:{String(Math.floor(u.eta_s % 60)).padStart(2, '0')}
        </span>
      )}
      {u.call && <span className="tnum text-[9px] text-faint shrink-0">{u.call}</span>}
    </motion.div>
  )
}

const ORDER = [2, 1, 3, 0] // onscene, enroute, returning, idle

export default function FleetStatus() {
  const units = useStore((s) => s.state?.units ?? EMPTY)
  const setPinned = useStore((s) => s.setPinned)
  const sorted = [...units].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.id.localeCompare(b.id),
  )
  const idle = units.filter((u) => u.status === 0).length
  const busy = units.length - idle
  const toggle = useStore((s) => s.toggleCollapsed)
  const isCollapsed = useStore((s) => s.collapsed.fleet)
  if (isCollapsed) return <CollapsedRail label="FLEET" side="r" onClick={() => toggle('fleet')} />

  return (
    <div className="flex flex-col h-full panel border-y-0 border-r-0">
      <PanelTitle
        right={
          <div className="flex items-center gap-2">
            <span className="tnum text-[10px] flex items-center gap-2">
              <span className="text-alpha">{idle} RDY</span>
              <span className="text-charlie">{busy} ACT</span>
            </span>
            <CollapseBtn icon="»" onClick={() => toggle('fleet')} />
          </div>
        }
      >
        Fleet Status
      </PanelTitle>
      <div className="flex-1 overflow-y-auto">
        {sorted.map((u) => (
          <UnitRow key={u.id} u={u} onClick={() => u.call && setPinned(u.call)} />
        ))}
        {sorted.length === 0 && (
          <div className="text-center text-faint text-[11px] hud tracking-widest py-10">
            — AWAITING UPLINK —
          </div>
        )}
      </div>
    </div>
  )
}
