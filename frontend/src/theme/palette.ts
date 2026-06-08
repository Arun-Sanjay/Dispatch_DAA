// Severity is the palette — color always means urgency.

export const SEVERITY = ['ECHO', 'DELTA', 'CHARLIE', 'BRAVO', 'ALPHA', 'OMEGA'] as const
export type Severity = (typeof SEVERITY)[number]

export const SEV_COLOR: Record<string, string> = {
  ECHO: '#FF2D3B',
  DELTA: '#FF7A1A',
  CHARLIE: '#FFC93C',
  BRAVO: '#38BDF8',
  ALPHA: '#34D399',
  OMEGA: '#64748B',
}

export const SEV_RGB: Record<string, [number, number, number]> = {
  ECHO: [255, 45, 59],
  DELTA: [255, 122, 26],
  CHARLIE: [255, 201, 60],
  BRAVO: [56, 189, 248],
  ALPHA: [52, 211, 153],
  OMEGA: [100, 116, 139],
}

export const SEV_RANK: Record<string, number> = {
  ECHO: 0, DELTA: 1, CHARLIE: 2, BRAVO: 3, ALPHA: 4, OMEGA: 5,
}

export const UNIT_COLOR: Record<string, string> = {
  ALS: '#2DD4BF',
  BLS: '#7DD3FC',
  RAPID: '#A78BFA',
  FIRE: '#FB923C',
}
export const UNIT_RGB: Record<string, [number, number, number]> = {
  ALS: [45, 212, 191],
  BLS: [125, 211, 252],
  RAPID: [167, 139, 250],
  FIRE: [251, 146, 60],
}

export const STATUS_NAME = ['IDLE', 'EN ROUTE', 'ON SCENE', 'RETURNING']
export const STATUS_COLOR = ['#34D399', '#FFC93C', '#FF2D3B', '#8B98A9']
export const CALL_STATUS = ['PENDING', 'ASSIGNED', 'EN ROUTE', 'ON SCENE', 'DONE', 'TIMED OUT']

export const ENGINE_COLOR: Record<string, string> = { optimal: '#2DD4BF', naive: '#9AA6B5' }
export const ENGINE_RGB: Record<string, [number, number, number]> = {
  optimal: [45, 212, 191],
  naive: [120, 132, 148],
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
