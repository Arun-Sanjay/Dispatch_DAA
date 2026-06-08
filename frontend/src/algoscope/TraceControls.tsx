export default function TraceControls({
  i, setI, len, playing, setPlaying,
}: {
  i: number
  setI: (n: number) => void
  len: number
  playing: boolean
  setPlaying: (b: boolean) => void
}) {
  return (
    <div className="h-11 border-t border-hair flex items-center gap-3 px-4 shrink-0 bg-panel">
      <button
        onClick={() => setPlaying(!playing)}
        className="w-8 h-7 grid place-items-center text-[11px] text-optimal border border-optimal/30 rounded-[3px] hover:bg-optimal/10"
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <button onClick={() => setI(0)} className="w-8 h-7 grid place-items-center text-muted hover:text-ink text-[12px]">
        ↺
      </button>
      <input
        type="range"
        min={0}
        max={len}
        value={Math.min(i, len)}
        onChange={(e) => setI(+e.target.value)}
        className="flex-1 accent-[#2DD4BF] h-1"
      />
      <span className="tnum text-[10px] text-faint w-24 text-right">
        STEP {Math.min(i, len)} / {len}
      </span>
    </div>
  )
}
