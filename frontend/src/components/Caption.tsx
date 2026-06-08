import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store/store'

export default function Caption() {
  const caption = useStore((s) => s.caption)
  return (
    <AnimatePresence>
      {caption && (
        <motion.div
          key={caption.title}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="absolute top-6 left-1/2 -translate-x-1/2 z-20 w-[540px] panel rounded-[6px] px-6 py-4 text-center"
          style={{ background: 'rgba(11,16,24,0.94)', borderColor: '#2DD4BF66', boxShadow: '0 0 50px -12px #2DD4BF77' }}
        >
          <div className="hud text-[13px] tracking-[0.12em] text-optimal mb-1.5">{caption.title}</div>
          <div className="text-[11.5px] text-muted leading-relaxed">{caption.sub}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
