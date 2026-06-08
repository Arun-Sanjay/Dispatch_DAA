import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../store/store'
import { CollapseBtn, CollapsedRail, PanelTitle } from '../components/ui'
import { STATUS_COLOR, STATUS_NAME, UNIT_COLOR } from '../theme/palette'
import type { InitMessage, UnitDTO } from '../types'

const EMPTY: UnitDTO[] = []
const TYPE_ORDER = ['ALS', 'BLS', 'RAPID', 'FIRE']

function UnitRow({ u, onClick, pad }: { u: UnitDTO; onClick: () => void; pad?: boolean }) {
  const color = UNIT_COLOR[u.type] || '#2DD4BF'
  const sc = STATUS_COLOR[u.status]
  return (
    <motion.div
      layout
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      onClick={onClick}
      className={`flex items-center gap-2.5 py-1.5 border-b border-hair/50 hover:bg-panelhi/50 ${pad ? 'pl-5 pr-3' : 'px-3'} ${u.call ? 'cursor-pointer' : ''}`}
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

function StationGroup({
  name,
  units,
  onPick,
}: {
  name: string
  units: UnitDTO[]
  onPick: (call: string | null) => void
}) {
  const comp = TYPE_ORDER.map((t) => [t, units.filter((u) => u.type === t).length] as const).filter(
    ([, n]) => n > 0,
  )
  const idle = units.filter((u) => u.status === 0).length
  const act = units.length - idle
  const local = [...units].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.id.localeCompare(b.id),
  )
  return (
    <div className="border-b border-hair">
      <div className="px-3 pt-2 pb-1.5 bg-panelhi/40">
        <div className="flex items-center gap-2">
          <span className="text-charlie text-[10px]">▣</span>
          <span className="hud text-[11px] tracking-[0.1em] text-ink truncate flex-1">{name}</span>
          <span className="tnum text-[9px] flex items-center gap-1.5 shrink-0">
            <span className="text-alpha">{idle} RDY</span>
            {act > 0 && <span className="text-charlie">{act} ACT</span>}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-1 pl-4">
          {comp.map(([t, n]) => (
            <span key={t} className="tnum text-[9px]" style={{ color: UNIT_COLOR[t] }}>
              {n} {t}
            </span>
          ))}
        </div>
      </div>
      {local.map((u) => (
        <UnitRow key={u.id} u={u} pad onClick={() => onPick(u.call)} />
      ))}
    </div>
  )
}

export default function FleetStatus() {
  const units = useStore((s) => s.state?.units ?? EMPTY)
  const init = useStore((s) => s.init)
  const setPinned = useStore((s) => s.setPinned)
  const toggle = useStore((s) => s.toggleCollapsed)
  const isCollapsed = useStore((s) => s.collapsed.fleet)
  const [view, setView] = useState<'status' | 'stations'>('status')

  const sorted = [...units].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.id.localeCompare(b.id),
  )
  const idle = units.filter((u) => u.status === 0).length
  const busy = units.length - idle

  const groups = useMemo(() => buildGroups(init, units), [init, units])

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

      <div className="flex shrink-0 border-b border-hair text-[9px] hud tracking-[0.14em]">
        {(['status', 'stations'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`flex-1 py-1.5 transition-colors ${
              view === v ? 'text-optimal bg-optimal/10' : 'text-faint hover:text-muted'
            }`}
            style={{ borderBottom: view === v ? '1.5px solid #2DD4BF' : '1.5px solid transparent' }}
          >
            {v === 'status' ? 'BY STATUS' : 'BY HOSPITAL'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {view === 'status' &&
          sorted.map((u) => <UnitRow key={u.id} u={u} onClick={() => u.call && setPinned(u.call)} />)}
        {view === 'stations' &&
          groups.map((g) => (
            <StationGroup
              key={g.name}
              name={g.name}
              units={g.units}
              onPick={(call) => call && setPinned(call)}
            />
          ))}
        {units.length === 0 && (
          <div className="text-center text-faint text-[11px] hud tracking-widest py-10">
            — AWAITING UPLINK —
          </div>
        )}
      </div>
    </div>
  )
}

function buildGroups(init: InitMessage | null, units: UnitDTO[]) {
  if (!init) return [] as { name: string; units: UnitDTO[] }[]
  const stationOf: Record<string, number> = {}
  init.fleet.forEach((f) => (stationOf[f.id] = f.station))
  return init.stations
    .map((st) => ({ name: st.name, units: units.filter((u) => stationOf[u.id] === st.id) }))
    .filter((g) => g.units.length > 0)
}
