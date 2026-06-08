import { useStore } from '../store/store'
import { SEVERITY, SEV_COLOR } from '../theme/palette'

export default function PlaceToolbar() {
  const placeMode = useStore((s) => s.placeMode)
  const placeLevel = useStore((s) => s.placeLevel)
  const setPlaceLevel = useStore((s) => s.setPlaceLevel)
  const setPlaceMode = useStore((s) => s.setPlaceMode)
  if (!placeMode) return null
  return (
    <div
      className="absolute top-3 left-1/2 -translate-x-1/2 z-20 panel rounded-[5px] px-3 py-2 flex items-center gap-3"
      style={{ background: 'rgba(11,16,24,0.94)', borderColor: '#2DD4BF55' }}
    >
      <span className="hud text-[10px] tracking-[0.14em] text-optimal">▣ CLICK MAP TO PLACE</span>
      <div className="flex items-center gap-1">
        {SEVERITY.map((s, i) => (
          <button
            key={s}
            onClick={() => setPlaceLevel(i)}
            title={s}
            className="w-7 h-7 rounded-sm grid place-items-center transition-all"
            style={{
              background: placeLevel === i ? `${SEV_COLOR[s]}22` : 'transparent',
              border: `1px solid ${placeLevel === i ? SEV_COLOR[s] : '#1F2A38'}`,
            }}
          >
            <span className="dot" style={{ background: SEV_COLOR[s] }} />
          </button>
        ))}
      </div>
      <span className="hud text-[10px] w-16" style={{ color: SEV_COLOR[SEVERITY[placeLevel]] }}>
        {SEVERITY[placeLevel]}
      </span>
      <button onClick={() => setPlaceMode(false)} className="text-faint hover:text-ink text-[10px] hud tracking-wider">
        DONE
      </button>
    </div>
  )
}
