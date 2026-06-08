import clsx from 'clsx'
import type { ReactNode } from 'react'

export function Btn({
  children, onClick, active, tone = 'default', title, className,
}: {
  children: ReactNode
  onClick?: () => void
  active?: boolean
  tone?: 'default' | 'danger' | 'accent'
  title?: string
  className?: string
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={clsx(
        'px-2.5 h-8 inline-flex items-center gap-1.5 text-[11px] hud-tight uppercase',
        'border rounded-[3px] transition-all duration-150 select-none',
        active
          ? 'bg-panelhi text-ink border-hair'
          : 'bg-transparent text-muted border-transparent hover:text-ink hover:border-hair',
        tone === 'danger' && !active && 'text-echo/80 hover:text-echo border-echo/20 hover:border-echo/50',
        tone === 'accent' && !active && 'text-optimal/90 hover:text-optimal border-optimal/25 hover:border-optimal/50',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Divider() {
  return <div className="w-px h-6 bg-hair mx-1" />
}

export function CollapseBtn({ icon, onClick, title }: { icon: string; onClick: () => void; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title || 'Collapse'}
      className="text-faint hover:text-ink text-[13px] leading-none px-1 -mr-1 transition-colors"
    >
      {icon}
    </button>
  )
}

export function CollapsedRail({ label, side, onClick }: { label: string; side: 'l' | 'r'; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={`Expand ${label}`}
      className="h-full w-full panel border-y-0 flex flex-col items-center justify-center gap-3 hover:bg-panelhi/40 transition-colors group"
    >
      <span className="text-optimal text-[14px] group-hover:scale-125 transition-transform">
        {side === 'l' ? '»' : '«'}
      </span>
      <span className="hud text-[10px] tracking-[0.26em] text-muted" style={{ writingMode: 'vertical-rl' }}>
        {label}
      </span>
      <span className="text-faint text-[10px]">{side === 'l' ? '»' : '«'}</span>
    </button>
  )
}

export function PanelTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-3 h-9 border-b border-hair shrink-0">
      <span className="hud text-[11px] uppercase tracking-[0.18em] text-muted">{children}</span>
      {right}
    </div>
  )
}

export function SurvivalRing({
  survival, color, size = 28, stroke = 3,
}: {
  survival: number
  color: string
  size?: number
  stroke?: number
}) {
  const r = (size - stroke - 1) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, survival))
  const off = c * (1 - v)
  const low = v < 0.28
  return (
    <svg width={size} height={size} className={low ? 'dp-pulse' : ''} style={{ flex: 'none' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1F2A38" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={c}
        strokeDashoffset={off}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{
          transition: 'stroke-dashoffset 0.35s linear',
          filter: low ? `drop-shadow(0 0 4px ${color})` : 'none',
        }}
      />
    </svg>
  )
}

export function StatusDot({ color, pulse }: { color: string; pulse?: boolean }) {
  return (
    <span
      className={clsx('dot', pulse && 'dp-pulse')}
      style={{ background: color, boxShadow: `0 0 6px ${color}99` }}
    />
  )
}
