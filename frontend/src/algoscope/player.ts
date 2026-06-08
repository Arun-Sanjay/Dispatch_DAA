import { useEffect, useState } from 'react'

/** Steps a trace from 0..length, auto-playing; resets when length changes. */
export function useTracePlayer(length: number, stepMs = 150) {
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(true)

  useEffect(() => {
    setI(0)
    setPlaying(true)
  }, [length])

  useEffect(() => {
    if (!playing || length === 0) return
    const id = setInterval(() => setI((v) => (v >= length ? v : v + 1)), stepMs)
    return () => clearInterval(id)
  }, [playing, length, stepMs])

  return { i, setI, playing, setPlaying, done: i >= length }
}
