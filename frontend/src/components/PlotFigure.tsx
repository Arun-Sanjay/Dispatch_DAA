import * as Plot from '@observablehq/plot'
import { useEffect, useRef } from 'react'

export default function PlotFigure({ options }: { options: Plot.PlotOptions }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const chart = Plot.plot({
      style: { background: 'transparent', color: '#E6EDF3', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' },
      ...options,
    })
    ref.current.append(chart)
    return () => chart.remove()
  }, [options])
  return <div ref={ref} />
}
