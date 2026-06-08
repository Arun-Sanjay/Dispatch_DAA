import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../store/store'
import { CollapseBtn, CollapsedRail, PanelTitle, SurvivalRing } from '../components/ui'
import { SEV_COLOR, UNIT_COLOR } from '../theme/palette'
import type { Rationale } from '../types'

const DESC: Record<string, string> = {
  ECHO: 'cardiac / respiratory arrest', DELTA: 'major trauma · anaphylaxis',
  CHARLIE: 'chest pain · fainting', BRAVO: 'fracture · allergic reaction',
  ALPHA: 'minor injury · stable', OMEGA: 'non-emergency transfer',
}

interface Entry { rationale: Rationale; level: string; unit: string; t: number }

function shortHosp(name: string) {
  return name.replace(/\s*Hospital$/i, '').replace(/\s*Med$/i, '')
}

function Empty() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center">
      <div className="hud text-[11px] tracking-widest text-faint">NO DISPATCH YET</div>
      <div className="text-[10px] text-faint leading-relaxed">
        When a unit is sent, its full reasoning appears here — the route, why that unit, the
        alternatives, and what the naïve engine would have done. Click any call to pin it.
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 flex-1">
      <span className="text-[8px] hud tracking-[0.14em] text-faint">{label}</span>
      <span className="tnum text-[12px]" style={{ color: color || '#E6EDF3' }}>{value}</span>
    </div>
  )
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-2.5 border-b border-hair/60">
      <div className="hud text-[8px] tracking-[0.2em] text-faint mb-1.5">{label}</div>
      {children}
    </div>
  )
}

export default function DecisionInspector() {
  const eventSeq = useStore((s) => s.eventSeq)
  const pinned = useStore((s) => s.pinnedCall)
  const setPinned = useStore((s) => s.setPinned)
  const setScope = useStore((s) => s.setScope)
  const calls = useStore((s) => s.state?.calls)
  const init = useStore((s) => s.init)
  const toggle = useStore((s) => s.toggleCollapsed)
  const isCollapsed = useStore((s) => s.collapsed.decision)
  const hospitalOf = useMemo(() => {
    const m: Record<string, string> = {}
    if (init) {
      const sName: Record<number, string> = {}
      init.stations.forEach((s) => (sName[s.id] = s.name))
      init.fleet.forEach((f) => (m[f.id] = sName[f.station] || ''))
    }
    return m
  }, [init])
  const [byCall, setByCall] = useState<Record<string, Entry>>({})
  const [latest, setLatest] = useState<string | null>(null)
  const [expand, setExpand] = useState(false)
  const lastSeq = useRef(-1)

  useEffect(() => {
    const st = useStore.getState().state
    if (!st || eventSeq === lastSeq.current) return
    lastSeq.current = eventSeq
    const add: Record<string, Entry> = {}
    let changed = false
    for (const e of st.events) {
      if (e.event === 'dispatch' && e.rationale && e.call) {
        add[e.call] = { rationale: e.rationale, level: e.level || '', unit: e.unit || '', t: st.t }
        setLatest(e.call)
        changed = true
      }
    }
    if (changed) setByCall((prev) => ({ ...prev, ...add }))
  }, [eventSeq])

  if (isCollapsed) return <CollapsedRail label="WHY" side="r" onClick={() => toggle('decision')} />

  const showId = pinned ?? latest
  const entry = showId ? byCall[showId] : undefined
  const liveCall = showId ? (calls || []).find((c) => c.id === showId) : undefined

  const header = (
    <PanelTitle
      right={
        <div className="flex items-center gap-2">
          {pinned ? (
            <button onClick={() => setPinned(null)} className="text-[9px] hud tracking-wider text-charlie hover:text-ink">
              PINNED ✕
            </button>
          ) : (
            <span className="text-[9px] hud tracking-wider text-optimal flex items-center gap-1">
              <span className="dot bg-optimal dp-pulse" /> LIVE
            </span>
          )}
          <CollapseBtn icon="»" onClick={() => toggle('decision')} />
        </div>
      }
    >
      Decision · Why
    </PanelTitle>
  )

  if (!entry) {
    return (
      <div className="flex flex-col h-full panel border-y-0 border-r-0">
        {header}
        <Empty />
      </div>
    )
  }

  const r = entry.rationale
  const lvl = entry.level
  const color = SEV_COLOR[lvl] || '#8B98A9'
  const ch = r.chosen
  const isOptimal = r.engine === 'optimal'
  const near = r.nearest
  const best = r.best_avail
  const sameAsNear = !!near && near.unit === ch.unit
  const vsNear = near ? +(ch.lives - near.lives).toFixed(2) : 0
  const oppGain = best ? +(best.lives - ch.lives).toFixed(2) : 0
  const lowCap = ch.capability < 0.7 && (lvl === 'ECHO' || lvl === 'DELTA')

  return (
    <div className="flex flex-col h-full panel border-y-0 border-r-0">
      {header}
      <div className="flex-1 overflow-y-auto">
        {/* CALL */}
        <Section label="THE CALL">
          <div className="flex items-center gap-2.5">
            {liveCall && <SurvivalRing survival={liveCall.survival} color={color} size={30} />}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="hud text-[13px]" style={{ color }}>{lvl}</span>
                <span className="tnum text-[10px] text-faint">{showId}</span>
              </div>
              <div className="text-[10px] text-muted truncate">{DESC[lvl] || ''}</div>
            </div>
            {liveCall && (
              <span className="tnum text-[14px] ml-auto" style={{ color }}>{Math.round(liveCall.survival * 100)}%</span>
            )}
          </div>
        </Section>

        {/* DISPATCH SUMMARY */}
        <Section label="DISPATCH DECISION">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="hud text-[9px] px-1.5 py-0.5 rounded-sm"
              style={{ color: UNIT_COLOR[ch.type], background: `${UNIT_COLOR[ch.type]}1A`, border: `1px solid ${UNIT_COLOR[ch.type]}55` }}>
              {ch.type}
            </span>
            <span className="tnum text-[13px] text-ink">{ch.unit}</span>
            <span className="text-[10px] text-muted">dispatched</span>
          </div>
          {hospitalOf[ch.unit] && (
            <div className="mb-2 flex items-center gap-1.5 text-[10px]">
              <span className="text-charlie">▣</span>
              <span className="text-faint">based at</span>
              <span className="hud text-[10px] tracking-wide text-muted">{hospitalOf[ch.unit]}</span>
            </div>
          )}
          <div className="flex gap-1">
            <Stat label="ETA" value={`${ch.travel_min.toFixed(1)}m`} color="#FFC93C" />
            <Stat label="SURVIVAL" value={`${ch.survival_pct}%`} color={color} />
            <Stat label="CAPABILITY" value={`${Math.round(ch.capability * 100)}%`} color={lowCap ? '#FF7A1A' : '#2DD4BF'} />
          </div>
          {lowCap && (
            <div className="mt-2 text-[9.5px] text-delta/90 leading-snug">
              ⚠ All ALS units are committed to other criticals — this is the best remaining unit.
            </div>
          )}
        </Section>

        {/* COUNTERFACTUAL */}
        <Section label="OPTIMAL vs. NAÏVE (NEAREST-UNIT)">
          <div className="text-[10.5px] leading-relaxed text-muted">
            {sameAsNear ? (
              lowCap ? (
                <>
                  <span className="text-delta">Forced compromise.</span> {ch.unit} is the nearest *available*
                  unit, but only {Math.round(ch.capability * 100)}% capability — every ALS is already
                  racing to a more critical call in this surge. Even optimal can't do better right now.
                </>
              ) : (
                <>
                  <span className="text-optimal">Optimal and naïve agree.</span> {ch.unit} is both the nearest
                  unit and fully capable for this call — no better option.
                </>
              )
            ) : isOptimal ? (
              vsNear > 0.02 ? (
                <>
                  <span className="text-optimal">Optimal pick.</span> The naïve nearest-unit
                  {near ? ` (${near.unit})` : ''} would save about{' '}
                  <span className="text-echo tnum">{vsNear.toFixed(2)}</span> fewer lives here — wrong
                  type or position for this acuity.
                </>
              ) : (
                <>
                  <span className="text-optimal">Optimal pick.</span> It kept the nearest unit free for a
                  higher-priority call; {ch.unit} still reaches this one in time.
                </>
              )
            ) : oppGain > 0.02 ? (
              <>
                <span className="text-naive">Naïve nearest-unit pick.</span> The survival-optimal engine
                would send <span className="text-optimal">{best?.unit}</span> instead — about{' '}
                <span className="text-alpha tnum">{oppGain.toFixed(2)}</span> more expected lives.
              </>
            ) : (
              <>
                <span className="text-naive">Naïve pick</span> — happens to match the best available unit.
              </>
            )}
          </div>
        </Section>

        {/* ROUTE */}
        <Section label="ROUTE · DIJKSTRA SHORTEST TRAVEL-TIME">
          <div className="flex gap-1 mb-2">
            <Stat label="DISTANCE" value={`${r.route.km.toFixed(1)} km`} />
            <Stat label="SEGMENTS" value={`${r.route.segments}`} />
            <Stat label="ETA" value={`${r.route.eta_min.toFixed(1)} min`} color="#FFC93C" />
          </div>
          <button
            onClick={() => setScope('dijkstra')}
            className="w-full h-7 text-[10px] hud-tight uppercase tracking-wider text-optimal border border-optimal/30 rounded-[3px] hover:bg-optimal/10"
          >
            ▶ watch the wavefront compute
          </button>
        </Section>

        {/* EXPANDABLE DETAIL */}
        <button
          onClick={() => setExpand((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-[9px] hud tracking-[0.16em] text-muted hover:text-ink border-b border-hair/60"
        >
          <span>FULL BREAKDOWN · {r.candidates.length} CANDIDATES</span>
          <span>{expand ? '▾' : '▸'}</span>
        </button>
        {expand && (
          <div className="px-3 py-2.5 border-b border-hair/60">
            <div className="text-[9px] text-faint mb-2 leading-relaxed">
              value = severity ({r.severity.toFixed(0)}) × survival(at ETA) × capability — maximised
              across all available units.
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1 text-[8px] hud tracking-wider text-faint px-1">
                <span className="w-14">UNIT</span>
                <span className="w-9 text-right">ETA</span>
                <span className="w-9 text-right">CAP</span>
                <span className="w-10 text-right">VALUE</span>
              </div>
              {r.candidates.map((cand) => {
                const isChosen = cand.tags.includes('chosen')
                const hosp = hospitalOf[cand.unit]
                return (
                  <div key={cand.unit} className="px-1 py-0.5 rounded-sm"
                    style={{ background: isChosen ? '#2DD4BF1A' : 'transparent', border: `1px solid ${isChosen ? '#2DD4BF55' : 'transparent'}` }}>
                    <div className="flex items-center gap-1 text-[10px]">
                      <span className="tnum w-14 truncate" style={{ color: UNIT_COLOR[cand.type] }}>{cand.unit}</span>
                      <span className="tnum w-9 text-right text-muted">{cand.travel_min != null ? `${cand.travel_min}m` : '—'}</span>
                      <span className="tnum w-9 text-right text-muted">{Math.round(cand.capability * 100)}%</span>
                      <span className="tnum w-10 text-right" style={{ color: isChosen ? '#2DD4BF' : '#8B98A9' }}>{cand.value.toFixed(0)}</span>
                    </div>
                    {(hosp || cand.reason) && (
                      <div className="flex items-center gap-1 text-[8px] text-faint pl-0.5 leading-tight">
                        {hosp && <span className="text-charlie/70">▣ {shortHosp(hosp)}</span>}
                        {cand.reason && <span className="truncate">· {cand.reason}</span>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="px-3 py-2.5 text-[9px] text-faint leading-relaxed">
          <span className="hud tracking-wider text-muted">HOW ROUTING WORKS · </span>
          Travel times come from Dijkstra's algorithm run on the real 15,667-node Bengaluru road graph
          with a hand-written binary heap — it settles nodes outward from the unit until it reaches the
          call, yielding the shortest-travel-time path. That ETA feeds the survival curve above.
        </div>
      </div>
    </div>
  )
}
