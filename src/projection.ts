import type { Game, Kind } from './game.ts'
export const DX = 54,
  DY = 24,
  STEP = 90
export type Pos = { x: number; z: number; h: number }
export type XY = { x: number; y: number }
export type Target = XY & { h: number; kind: Kind | 'depot' | 'core' | 'story'; id: number; empty: boolean }
export function point(kind: Kind, id: number): Pos {
  if (kind === 'rack') return { x: Math.floor((id % 6) / 3), z: (id % 3) + 1, h: Math.floor(id / 6) * STEP }
  return { x: 2.4 + (id % 2), z: id < 6 ? Math.floor(id / 2) : -1 - Math.floor((id - 6) / 2), h: 0 }
}
export function project({ x, z, h }: Pos, view: number): XY {
  const u = (x - z) * DX,
    v = (x + z) * DY
  switch (view) {
    case 1:
      return { x: -(x + z) * DX, y: (x - z) * DY - h }
    case 2:
      return { x: -u, y: -v - h }
    case 3:
      return { x: (x + z) * DX, y: (z - x) * DY - h }
    default:
      return { x: u, y: v - h }
  }
}
export function supports(level: number, view: number) {
  const h = (level - 1) * STEP
  return [-0.43, 1.43].flatMap((x) => [0.58, 3.42].map((z) => project({ x, z, h }, view)))
}
export function locate(p: XY, h: number, view: number) {
  const u = p.x / DX,
    v = (p.y + h) / DY
  const a = (u + v) / 2,
    b = (v - u) / 2
  return [
    { x: a, z: b },
    { x: b, z: -a },
    { x: -a, z: -b },
    { x: -b, z: a },
  ][view]
}
export function visibleRow(ox: number, oy: number, w: number, h: number, view: number) {
  return Math.round(locate({ x: w / 2 - ox, y: h / 2 - oy }, 0, view).z)
}
export function center(g: Game, floor: number, view: number) {
  const top = Math.min(floor, g.floors) - 1
  const pos = top > 2 ? { x: 0.5, z: 2, h: top * STEP - 70 } : { x: 2.22, z: 1.5, h: 14 + top * 45 }
  return project(pos, view)
}
export function hit(items: readonly Target[], x: number, y: number, building?: Kind) {
  for (let i = items.length - 1; i >= 0; i--) {
    const p = items[i],
      dx = Math.abs(p.x - x),
      dy = p.y - y
    if (building && (!p.empty || p.kind !== building)) continue
    if (dx < 42 && dy < p.h + 18 - dx * 0.42 && dy > dx * 0.42 - 19) return p
  }
}
