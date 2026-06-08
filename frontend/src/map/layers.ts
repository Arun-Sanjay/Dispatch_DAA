import { ScatterplotLayer, PathLayer, TextLayer } from '@deck.gl/layers'
import type { InitMessage, StateMessage, UnitDTO, CallDTO, Engine } from '../types'
import { SEV_RGB, SEV_RANK, UNIT_RGB } from '../theme/palette'
import { interpAlong } from './geo'

export interface Shockwave {
  lon: number
  lat: number
  color: [number, number, number]
  start: number
  big?: boolean
}

export interface LayerCtx {
  init: InitMessage | null
  state: StateMessage | null
  engine: Engine
  now: number
  stateWall: number
  paused: boolean
  speed: number
  shockwaves: Shockwave[]
}

const MOVING = new Set([1, 3]) // ENROUTE, RETURNING
const LABEL_BG: [number, number, number, number] = [9, 13, 20, 190]

function predictedSimTime(ctx: LayerCtx): number {
  if (!ctx.state) return 0
  const dt = ctx.paused ? 0 : ((ctx.now - ctx.stateWall) / 1000) * ctx.speed
  return ctx.state.t + dt
}

function unitPos(u: UnitDTO, simT: number): [number, number] {
  if (u.route && u.route.length > 1 && u.route_duration) {
    const start = simT - (u.route_elapsed || 0)
    const frac = Math.min(1, Math.max(0, (simT - start) / u.route_duration))
    return interpAlong(u.route, frac)
  }
  return [u.lon, u.lat]
}

// Clean, legible layer stack — one clear marker per entity, labelled, with an explicit
// line connecting each en-route unit to the call it was sent to. No halo soup.
export function buildLayers(ctx: LayerCtx) {
  const { state, init, now } = ctx
  const simT = predictedSimTime(ctx)
  const layers: any[] = []
  if (!state) return layers

  const units = state.units
  const calls = state.calls
  const pending = calls.filter((c) => c.status <= 2) // pending / assigned / en-route
  const moving = units.filter((u) => u.route && u.route.length > 1 && MOVING.has(u.status))
  const pulse = (period: number) => 0.5 + 0.5 * Math.sin((now / period) * Math.PI * 2)
  const upos = new Map(units.map((u) => [u.id, unitPos(u, simT)]))

  // 1 — stations (dim anchors with names)
  if (init) {
    layers.push(
      new ScatterplotLayer({
        id: 'stations',
        data: init.stations,
        getPosition: (s: any) => [s.lon, s.lat],
        getRadius: 5,
        radiusUnits: 'pixels',
        radiusMinPixels: 4,
        filled: true,
        stroked: true,
        getFillColor: [18, 24, 33, 255],
        getLineColor: [120, 140, 165, 150],
        getLineWidth: 1.4,
        lineWidthUnits: 'pixels',
      }),
      new TextLayer({
        id: 'station-labels',
        data: init.stations,
        getPosition: (s: any) => [s.lon, s.lat],
        getText: (s: any) => s.name.toUpperCase(),
        getSize: 9,
        getColor: [120, 136, 156, 200],
        getPixelOffset: [0, -11],
        fontFamily: 'JetBrains Mono, monospace',
        fontWeight: 500,
        characterSet: 'auto',
        billboard: true,
        background: true,
        getBackgroundColor: [9, 13, 20, 130],
        backgroundPadding: [3, 1],
      }),
    )
  }

  // 2 — dispatch lines (each en-route unit → its call). This is the whole story made visible.
  layers.push(
    new PathLayer({
      id: 'dispatch-lines',
      data: moving,
      getPath: (u: UnitDTO) => u.route!,
      getColor: (u: UnitDTO) => {
        const c = calls.find((k) => k.id === u.call)
        const rgb = c ? SEV_RGB[c.level] : [45, 212, 191]
        return [rgb[0], rgb[1], rgb[2], u.status === 3 ? 70 : 165]
      },
      getWidth: 2.4,
      widthUnits: 'pixels',
      capRounded: true,
      jointRounded: true,
    }),
  )

  // 3 — call-arrival shockwave (brief, draws the eye to a new call)
  const waves = ctx.shockwaves.map((w) => ({ w, age: (now - w.start) / 1000 })).filter((x) => x.age < 1.0)
  if (waves.length) {
    layers.push(
      new ScatterplotLayer({
        id: 'shock',
        data: waves,
        getPosition: (x: any) => [x.w.lon, x.w.lat],
        getRadius: (x: any) => 100 + x.age * 850,
        radiusUnits: 'meters',
        filled: false,
        stroked: true,
        getLineColor: (x: any) => [x.w.color[0], x.w.color[1], x.w.color[2], Math.max(0, 150 * (1 - x.age))],
        getLineWidth: 1.5,
        lineWidthUnits: 'pixels',
        updateTriggers: { getRadius: now, getLineColor: now },
      }),
    )
  }

  // 4 — urgency ring on Echo/Delta calls only (a clear "this one is critical" pulse)
  const urgent = pending.filter((c) => SEV_RANK[c.level] <= 1)
  layers.push(
    new ScatterplotLayer({
      id: 'urgent-ring',
      data: urgent,
      getPosition: (c: CallDTO) => [c.lon, c.lat],
      getRadius: () => 130 + 55 * pulse(850),
      radiusUnits: 'meters',
      radiusMinPixels: 11,
      filled: false,
      stroked: true,
      getLineColor: (c: CallDTO) => {
        const rgb = SEV_RGB[c.level]
        return [rgb[0], rgb[1], rgb[2], 160]
      },
      getLineWidth: 1.5,
      lineWidthUnits: 'pixels',
      updateTriggers: { getRadius: now },
    }),
  )

  // 5 — call pins (bold dot, white ring)
  layers.push(
    new ScatterplotLayer({
      id: 'call-pins',
      data: pending,
      getPosition: (c: CallDTO) => [c.lon, c.lat],
      getRadius: 6.5,
      radiusUnits: 'pixels',
      radiusMinPixels: 5,
      stroked: true,
      getLineColor: [240, 245, 250, 230],
      getLineWidth: 1.5,
      lineWidthUnits: 'pixels',
      getFillColor: (c: CallDTO) => {
        const rgb = SEV_RGB[c.level]
        return [rgb[0], rgb[1], rgb[2], 255]
      },
    }),
  )

  // 6 — call labels (severity word)
  layers.push(
    new TextLayer({
      id: 'call-labels',
      data: pending,
      getPosition: (c: CallDTO) => [c.lon, c.lat],
      getText: (c: CallDTO) => c.level,
      getSize: 10,
      getColor: (c: CallDTO) => {
        const rgb = SEV_RGB[c.level]
        return [rgb[0], rgb[1], rgb[2], 255]
      },
      getPixelOffset: [0, 13],
      fontFamily: 'Chakra Petch, sans-serif',
      fontWeight: 600,
      characterSet: 'auto',
      billboard: true,
      background: true,
      getBackgroundColor: LABEL_BG,
      backgroundPadding: [4, 2],
    }),
  )

  // 7 — unit badges (type-coloured; bright when active, dim when idle)
  layers.push(
    new ScatterplotLayer({
      id: 'unit-badges',
      data: units,
      getPosition: (u: UnitDTO) => upos.get(u.id)!,
      getRadius: (u: UnitDTO) => (MOVING.has(u.status) ? 8 : u.status === 2 ? 8 : 6),
      radiusUnits: 'pixels',
      radiusMinPixels: 5,
      stroked: true,
      getLineColor: (u: UnitDTO) =>
        u.status === 0 ? [120, 140, 165, 150] : [240, 245, 250, 235],
      getLineWidth: 1.6,
      lineWidthUnits: 'pixels',
      getFillColor: (u: UnitDTO) => {
        const rgb = UNIT_RGB[u.type] || [45, 212, 191]
        return [rgb[0], rgb[1], rgb[2], u.status === 0 ? 150 : 255]
      },
      updateTriggers: { getPosition: simT },
    }),
  )

  // 8 — unit labels (active units only, so idle station clusters stay clean)
  const active = units.filter((u) => MOVING.has(u.status) || u.status === 2)
  layers.push(
    new TextLayer({
      id: 'unit-labels',
      data: active,
      getPosition: (u: UnitDTO) => upos.get(u.id)!,
      getText: (u: UnitDTO) => u.id,
      getSize: 9,
      getColor: [230, 237, 243, 255],
      getPixelOffset: [0, -12],
      fontFamily: 'JetBrains Mono, monospace',
      fontWeight: 600,
      characterSet: 'auto',
      billboard: true,
      background: true,
      getBackgroundColor: LABEL_BG,
      backgroundPadding: [4, 2],
      updateTriggers: { getPosition: simT },
    }),
  )

  return layers
}
