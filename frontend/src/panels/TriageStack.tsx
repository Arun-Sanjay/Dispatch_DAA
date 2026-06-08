import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store/store'
import { CollapseBtn, CollapsedRail, PanelTitle, SurvivalRing } from '../components/ui'
import { CALL_STATUS, SEV_COLOR, SEV_RANK } from '../theme/palette'
import type { CallDTO } from '../types'

const EMPTY: CallDTO[] = []

function fmtAge(s: number) {
  const m = Math.floor(s / 60)
  const ss = Math.floor(s % 60)
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

function CallRow({ c, pinned, onClick }: { c: CallDTO; pinned: boolean; onClick: () => void }) {
  const color = SEV_COLOR[c.level]
  const active = c.status >= 1
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -16, height: 0 }}
      animate={{ opacity: 1, x: 0, height: 'auto' }}
      exit={{ opacity: 0, x: 16, height: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="relative"
    >
      <div
        onClick={onClick}
        className="flex items-center gap-2.5 pl-3 pr-2.5 py-2 border-b border-hair/60 cursor-pointer hover:bg-panelhi/50"
        style={{ background: pinned ? '#2DD4BF12' : undefined }}
      >
        <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: color }} />
        <SurvivalRing survival={c.survival} color={color} size={30} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="hud text-[12px] tracking-wider" style={{ color }}>
              {c.level}
            </span>
            {c.kind === 1 && (
              <span className="text-[8px] hud px-1 rounded-sm bg-delta/20 text-delta">FIRE</span>
            )}
            <span className="tnum text-[10px] text-faint ml-auto">{c.id}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="tnum text-[10px] text-muted">⏱ {fmtAge(c.age_s)}</span>
            <span className="text-[9px] hud tracking-wider" style={{ color: active ? '#8B98A9' : color }}>
              {CALL_STATUS[c.status]}
            </span>
            {c.unit && <span className="tnum text-[9px] text-optimal ml-auto">→ {c.unit}</span>}
          </div>
        </div>
        <span className="tnum text-[11px] tabular-nums" style={{ color }}>
          {Math.round(c.survival * 100)}%
        </span>
      </div>
    </motion.div>
  )
}

export default function TriageStack() {
  const calls = useStore((s) => s.state?.calls ?? EMPTY)
  const pinned = useStore((s) => s.pinnedCall)
  const setPinned = useStore((s) => s.setPinned)
  const pending = [...calls]
    .filter((c) => c.status <= 3)
    .sort((a, b) => SEV_RANK[a.level] - SEV_RANK[b.level] || b.age_s - a.age_s)
    .slice(0, 13)
  const waiting = calls.filter((c) => c.status === 0).length
  const toggle = useStore((s) => s.toggleCollapsed)
  const isCollapsed = useStore((s) => s.collapsed.triage)
  if (isCollapsed) return <CollapsedRail label="TRIAGE" side="l" onClick={() => toggle('triage')} />

  return (
    <div className="flex flex-col h-full panel border-y-0 border-l-0">
      <PanelTitle
        right={
          <div className="flex items-center gap-2">
            <span className="tnum text-[11px] text-echo flex items-center gap-1">
              <span className="dot bg-echo dp-pulse" /> {waiting} WAITING
            </span>
            <CollapseBtn icon="«" onClick={() => toggle('triage')} />
          </div>
        }
      >
        Incoming · Triage Stack
      </PanelTitle>
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence initial={false}>
          {pending.map((c) => (
            <CallRow
              key={c.id}
              c={c}
              pinned={pinned === c.id}
              onClick={() => setPinned(pinned === c.id ? null : c.id)}
            />
          ))}
        </AnimatePresence>
        {pending.length === 0 && (
          <div className="text-center text-faint text-[11px] hud tracking-widest py-10">
            — NO ACTIVE CALLS —
          </div>
        )}
      </div>
    </div>
  )
}
