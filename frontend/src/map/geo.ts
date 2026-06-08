// Geometry helpers for client-side, frame-rate motion between 8 Hz server updates.

export function interpAlong(route: [number, number][], frac: number): [number, number] {
  if (!route.length) return [0, 0]
  if (route.length === 1 || frac <= 0) return route[0]
  if (frac >= 1) return route[route.length - 1]
  const seg: number[] = []
  let total = 0
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]
    const b = route[i + 1]
    const d = Math.hypot(a[0] - b[0], a[1] - b[1])
    seg.push(d)
    total += d
  }
  if (total === 0) return route[0]
  const target = frac * total
  let acc = 0
  for (let i = 0; i < seg.length; i++) {
    if (acc + seg[i] >= target) {
      const t = (target - acc) / seg[i]
      const a = route[i]
      const b = route[i + 1]
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
    acc += seg[i]
  }
  return route[route.length - 1]
}

export function headingAt(route: [number, number][], frac: number): number {
  if (route.length < 2) return 0
  const i = Math.min(route.length - 2, Math.max(0, Math.floor(frac * (route.length - 1))))
  const a = route[i]
  const b = route[i + 1]
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
}

// Absolute-sim-time timestamps along a route so all TripsLayer trails share one clock.
export function tripTimestamps(
  route: [number, number][],
  startSim: number,
  duration: number,
): number[] {
  const seg: number[] = []
  let total = 0
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i]
    const b = route[i + 1]
    const d = Math.hypot(a[0] - b[0], a[1] - b[1])
    seg.push(d)
    total += d
  }
  const ts = [startSim]
  let acc = 0
  for (let i = 0; i < seg.length; i++) {
    acc += seg[i]
    ts.push(startSim + (total ? acc / total : 0) * duration)
  }
  return ts
}
