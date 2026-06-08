import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/store'
import { SEV_COLOR } from '../theme/palette'

const DESC: Record<string, string> = {
  ECHO: 'cardiac arrest', DELTA: 'major trauma', CHARLIE: 'chest pain',
  BRAVO: 'fracture', ALPHA: 'minor injury', OMEGA: 'transfer',
}

interface Entry {
  id: number
  tag: string
  color: string
  text: string
  t: number
}

function fmt(s: number) {
  const m = Math.floor(s / 60)
  const ss = Math.floor(s % 60)
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

export default function DispatchLog() {
  const eventSeq = useStore((s) => s.eventSeq)
  const [log, setLog] = useState<Entry[]>([])
  const lastSeq = useRef(-1)
  const idc = useRef(0)

  useEffect(() => {
    const st = useStore.getState().state
    if (!st || eventSeq === lastSeq.current) return
    lastSeq.current = eventSeq
    const add: Entry[] = []
    for (const e of st.events) {
      const t = st.t
      if (e.event === 'call_new')
        add.push({ id: idc.current++, t, tag: 'CALL', color: SEV_COLOR[e.level || 'OMEGA'], text: `${e.level} · ${DESC[e.level || 'OMEGA']}` })
      else if (e.event === 'dispatch')
        add.push({ id: idc.current++, t, tag: 'SEND', color: '#2DD4BF', text: `${e.unit} → ${e.call} · ${e.level}` })
      else if (e.event === 'onscene')
        add.push({ id: idc.current++, t, tag: 'ARRIVE', color: '#34D399', text: `${e.unit} on scene · ${fmt(e.response_s || 0)}` })
      else if (e.event === 'timeout')
        add.push({ id: idc.current++, t, tag: 'LOST', color: '#FF2D3B', text: `${e.call} · ${e.level} timed out` })
    }
    if (add.length) setLog((l) => [...add.reverse(), ...l].slice(0, 30))
  }, [eventSeq])

  return (
    <div
      className="absolute bottom-3 left-3 w-[306px] z-10 panel rounded-[4px] overflow-hidden"
      style={{ background: 'rgba(12,17,25,0.86)', backdropFilter: 'blur(3px)' }}
    >
      <div className="px-3 h-7 flex items-center border-b border-hair">
        <span className="hud text-[10px] tracking-[0.16em] text-muted">DISPATCH LOG</span>
        <span className="ml-auto dot bg-optimal dp-pulse" />
      </div>
      <div className="max-h-[148px] overflow-y-auto py-1">
        {log.length === 0 && (
          <div className="px-3 py-3 text-faint text-[10px] hud tracking-wider">AWAITING CALLS…</div>
        )}
        {log.map((e) => (
          <div key={e.id} className="flex items-center gap-2 px-3 py-[3px] text-[10px]">
            <span className="tnum text-faint w-9 shrink-0">{fmt(e.t)}</span>
            <span
              className="hud text-[8px] px-1 rounded-sm w-12 text-center shrink-0"
              style={{ color: e.color, background: `${e.color}1A`, border: `1px solid ${e.color}40` }}
            >
              {e.tag}
            </span>
            <span className="text-muted truncate">{e.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
