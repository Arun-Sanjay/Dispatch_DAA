import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store/store'

const TONE: Record<string, string> = {
  optimal: '#2DD4BF',
  echo: '#FF2D3B',
  delta: '#FF7A1A',
}

export default function Toast() {
  const toast = useStore((s) => s.toast)
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -16, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="fixed top-[68px] left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 panel-hi rounded-[4px] flex items-center gap-2.5"
          style={{
            borderColor: `${TONE[toast.tone] || '#2DD4BF'}66`,
            boxShadow: `0 0 30px -6px ${TONE[toast.tone] || '#2DD4BF'}77`,
          }}
        >
          <span className="dot dp-pulse" style={{ background: TONE[toast.tone] || '#2DD4BF' }} />
          <span className="hud text-[12px] tracking-[0.14em]" style={{ color: TONE[toast.tone] || '#2DD4BF' }}>
            {toast.text}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
