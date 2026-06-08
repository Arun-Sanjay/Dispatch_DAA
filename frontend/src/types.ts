// Wire contracts — mirror of the backend messages (app/main.py, sim/dual.py).

export type Engine = 'optimal' | 'naive'

export interface Station {
  id: number
  name: string
  lon: number
  lat: number
}

export interface FleetUnit {
  id: string
  type: string // ALS | BLS | RAPID | FIRE
  station: number
}

export interface InitMessage {
  type: 'init'
  center: [number, number] // [lat, lon]
  bbox: [number, number, number, number] // [minlon, minlat, maxlon, maxlat]
  source: string
  stations: Station[]
  fleet: FleetUnit[]
  labels: { optimal: string; naive: string }
}

export interface UnitDTO {
  id: string
  type: string
  status: number // 0 idle, 1 enroute, 2 onscene, 3 returning
  phase: string
  lon: number
  lat: number
  call: string | null
  eta_s: number
  route?: [number, number][]
  route_duration?: number
  route_elapsed?: number
}

export interface CallDTO {
  id: string
  level: string
  kind: number // 0 medical, 1 fire
  lon: number
  lat: number
  status: number // 0 pending,1 assigned,2 enroute,3 onscene,4 done,5 timed_out
  age_s: number
  survival: number // 0..1 current
  unit: string | null
}

export interface Metrics {
  lives_saved: number
  lives_lost: number
  served: number
  timed_out: number
  calls_total: number
  late_high: number
  high_total: number
  late_rate: number
  avg_response_s: number
}

export interface Candidate {
  unit: string
  type: string
  travel_min: number | null
  capability: number
  value: number
  tags: string[]
  reason: string
}

export interface Rationale {
  engine: string
  severity: number
  chosen: { unit: string; type: string; travel_min: number; survival_pct: number; capability: number; lives: number }
  route: { km: number; eta_min: number; segments: number }
  nearest: { unit: string; value: number; lives: number } | null
  best_avail: { unit: string; value: number; lives: number } | null
  candidates: Candidate[]
}

export interface SimEvent {
  event: string // call_new | dispatch | onscene | timeout | surge
  id?: string
  call?: string
  unit?: string
  unit_type?: string
  level?: string
  kind?: number
  lon?: number
  lat?: number
  route?: [number, number][]
  duration?: number
  response_s?: number
  lives?: number
  rationale?: Rationale
}

export interface StateMessage {
  type: 'state'
  engine: Engine
  t: number
  speed: number
  ambient?: boolean
  paused?: boolean
  units: UnitDTO[]
  calls: CallDTO[]
  events: SimEvent[]
  metrics: { optimal: Metrics; naive: Metrics }
}
