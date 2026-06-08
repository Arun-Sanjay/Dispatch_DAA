import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../store/store'

const LINES = [
  'ESTABLISHING SECURE UPLINK',
  'LOADING ROAD GRAPH · 15,667 NODES · BENGALURU',
  'CALIBRATING MPDS SURVIVAL MODEL',
  'SPOOLING DISPATCH ENGINES · OPTIMAL ▸ NAIVE',
  'FLEET ONLINE · 14 UNITS · 6 STATIONS',
  'TACTICAL DISPATCH READY',
]

export default function BootSequence() {
  const finishBoot = useStore((s) => s.finishBoot)
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((v) => Math.min(LINES.length, v + 1)), 340)
    const done = setTimeout(finishBoot, 2700)
    return () => {
      clearInterval(t)
      clearTimeout(done)
    }
  }, [finishBoot])

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.7 }}
      className="fixed inset-0 z-50 bg-void flex flex-col items-center justify-center hud-grid fx-vignette"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="flex items-center gap-3 mb-8"
      >
        <div className="relative w-9 h-9">
          <div className="absolute inset-0 rotate-45 border-2 border-optimal/70" />
          <div className="absolute inset-2 rotate-45 bg-optimal/80 dp-pulse" />
        </div>
        <div className="hud text-[34px] font-bold tracking-[0.18em] text-ink">
          DISPATCH<span className="text-optimal">PULSE</span>
        </div>
      </motion.div>

      <div className="w-[420px] flex flex-col gap-1.5">
        {LINES.map((l, idx) => (
          <motion.div
            key={l}
            initial={{ opacity: 0, x: -8 }}
            animate={idx < i ? { opacity: 1, x: 0 } : { opacity: 0.15, x: -8 }}
            transition={{ duration: 0.3 }}
            className="flex items-center gap-2 tnum text-[11px]"
          >
            <span className={idx < i ? 'text-optimal' : 'text-faint'}>{idx < i ? '✓' : '·'}</span>
            <span className={idx < i ? 'text-muted' : 'text-faint'}>{l}</span>
          </motion.div>
        ))}
      </div>

      <div className="w-[420px] h-[3px] bg-hair mt-7 overflow-hidden rounded-full">
        <motion.div
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: 2.6, ease: 'easeInOut' }}
          className="h-full bg-optimal"
          style={{ boxShadow: '0 0 12px #2DD4BF' }}
        />
      </div>
      <div className="mt-3 text-[9px] hud tracking-[0.34em] text-faint">
        DESIGN & ANALYSIS OF ALGORITHMS · EXPERIENTIAL LEARNING
      </div>
    </motion.div>
  )
}
