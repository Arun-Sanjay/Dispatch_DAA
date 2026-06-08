import NumberFlow from '@number-flow/react'
import { useStore } from '../store/store'
import type { Metrics } from '../types'

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col items-center leading-none gap-1">
      <span className="text-[8px] hud tracking-[0.18em] text-faint">{label}</span>
      <span className="tnum text-[12px]" style={{ color: color || '#8B98A9' }}>
        {value}
      </span>
    </div>
  )
}

function EngineBlock({
  m, label, color, align,
}: {
  m: Metrics
  label: string
  color: string
  align: 'left' | 'right'
}) {
  return (
    <div className={`flex flex-col ${align === 'right' ? 'items-end' : 'items-start'} justify-center gap-1`}>
      <span className="hud text-[10px] tracking-[0.18em]" style={{ color }}>
        {label}
      </span>
      <div className="flex items-end gap-2" style={{ flexDirection: align === 'right' ? 'row-reverse' : 'row' }}>
        <NumberFlow
          value={m.lives_saved}
          format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
          className="tnum text-[40px] leading-none font-semibold"
          style={{ color, textShadow: `0 0 22px ${color}55` }}
        />
        <span className="hud text-[9px] text-faint mb-1.5 tracking-widest">LIVES</span>
      </div>
      <div className="flex gap-4 mt-0.5" style={{ flexDirection: align === 'right' ? 'row-reverse' : 'row' }}>
        <Stat label="LATE-RATE" value={`${Math.round(m.late_rate * 100)}%`} color={color} />
        <Stat label="AVG RESP" value={`${Math.floor(m.avg_response_s / 60)}:${String(Math.floor(m.avg_response_s % 60)).padStart(2, '0')}`} />
        <Stat label="SERVED" value={`${m.served}`} />
        <Stat label="LOST" value={`${m.timed_out}`} color={m.timed_out > 0 ? '#FF7A1A' : undefined} />
      </div>
    </div>
  )
}

export default function ComparisonBar() {
  const metrics = useStore((s) => s.state?.metrics)
  const labels = useStore((s) => s.init?.labels)
  const o = metrics?.optimal ?? ({} as Metrics)
  const n = metrics?.naive ?? ({} as Metrics)
  const ov = o.lives_saved ?? 0
  const nv = n.lives_saved ?? 0
  const total = Math.max(0.001, ov + nv)
  const oFrac = ov / total
  const delta = ov - nv

  return (
    <div className="h-[104px] shrink-0 panel border-x-0 border-b-0 grid grid-cols-[1fr_auto_1fr] items-center px-8 gap-8 relative z-20">
      <EngineBlock m={o} label={labels?.optimal ?? 'SURVIVAL-OPTIMAL'} color="#2DD4BF" align="right" />

      {/* center divergence */}
      <div className="flex flex-col items-center gap-1.5 w-[280px]">
        <span className="text-[9px] hud tracking-[0.2em] text-faint">EXPECTED LIVES SAVED · LIVE Δ</span>
        <div className="flex items-baseline gap-1.5">
          <span className="hud text-[12px] text-faint">Δ</span>
          <NumberFlow
            value={delta}
            prefix={delta >= 0 ? '+' : ''}
            format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            className="tnum text-[28px] leading-none font-bold"
            style={{ color: delta >= 0 ? '#2DD4BF' : '#FF7A1A', textShadow: '0 0 18px #2DD4BF55' }}
          />
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden flex bg-void border border-hair">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${oFrac * 100}%`, background: 'linear-gradient(90deg,#0d9488,#2DD4BF)' }}
          />
          <div className="h-full flex-1 transition-all duration-500" style={{ background: '#3a4452' }} />
        </div>
        <span className="text-[8px] hud tracking-[0.2em] text-faint">
          {delta >= 0 ? 'OPTIMAL AHEAD' : 'NAIVE AHEAD'} · {ov.toFixed(1)} vs {nv.toFixed(1)}
        </span>
      </div>

      <EngineBlock m={n} label={labels?.naive ?? 'NAIVE DISPATCHER'} color="#9AA6B5" align="left" />
    </div>
  )
}
