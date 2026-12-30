import type { World } from './world.ts'
import type { Target, XY } from './projection.ts'

export function zoom(world: World, factor: number, cx?: number, cy?: number) {
  const screen = world.canvas.getBoundingClientRect()
  const x = (cx ?? (screen.width * world.origin.x) / world.w) / world.scale - world.origin.x
  const y = (cy ?? (screen.height * world.origin.y) / world.h) / world.scale - world.origin.y
  const old = world.zoom
  world.zoom = Math.min(3.5, Math.max(0.55, old * factor))
  if (world.zoom === old) return
  world.resize()
  world.pan.x += x * (old / world.zoom - 1)
  world.pan.y += y * (old / world.zoom - 1)
}
export function controls(world: World, onSelect: (t: Target) => void, act: (key: string) => void) {
  const canvas = world.canvas
  const points = new Map<number, XY>()
  let drag = false,
    first: XY = { x: 0, y: 0 },
    distance = 0
  const gap = () => {
    const [a, b] = [...points.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    const p = { x: e.clientX, y: e.clientY }
    points.set(e.pointerId, p)
    if (points.size === 1) {
      drag = false
      first = p
    } else {
      drag = true
      distance = gap()
    }
  })
  canvas.addEventListener('pointermove', (e) => {
    const before = points.get(e.pointerId)
    const x = e.clientX,
      y = e.clientY
    if (!before) {
      if (e.pointerType === 'mouse') {
        world.hover = world.select(x, y)
        canvas.style.cursor = world.hover ? 'pointer' : 'grab'
      }
      return
    }
    points.set(e.pointerId, { x, y })
    if (points.size === 2) {
      const [a, b] = [...points.values()],
        next = gap()
      if (distance > 1 && next > 1) zoom(world, next / distance, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5)
      distance = next
    } else if (points.size === 1) {
      if (Math.hypot(x - first.x, y - first.y) > 5) drag = true
      if (drag) {
        world.hover = undefined
        world.pan.x += (x - before.x) / world.scale
        world.pan.y += (y - before.y) / world.scale
      }
    }
  })
  canvas.addEventListener('pointerup', (e) => {
    if (!points.delete(e.pointerId)) return
    if (points.size || drag || Math.hypot(e.clientX - first.x, e.clientY - first.y) > 6) return
    const t = world.select(e.clientX, e.clientY)
    if (t) onSelect(t)
  })
  canvas.addEventListener('lostpointercapture', (e) => points.delete(e.pointerId))
  canvas.addEventListener('pointercancel', (e) => points.delete(e.pointerId))
  canvas.addEventListener('pointerleave', () => (world.hover = undefined))
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      zoom(world, Math.exp(-Math.sign(e.deltaY) * 0.12), e.clientX, e.clientY)
    },
    { passive: false },
  )
  document.addEventListener('keydown', (e) => {
    if (document.activeElement?.id === 'dc-choice') return
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || document.querySelector('dialog[open]')) return
    if (e.key === ' ' && document.activeElement?.tagName === 'BUTTON') return
    const map: Record<string, string> = {
      ' ': 'pause',
      Escape: 'cancel',
      r: 'rotate',
      R: 'rotate',
      '+': 'plus',
      '-': 'minus',
      Home: 'center',
    }
    if (map[e.key]) {
      e.preventDefault()
      act(map[e.key])
      return
    }
    if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      world.pan.x += e.key === 'ArrowLeft' ? 25 : e.key === 'ArrowRight' ? -25 : 0
      world.pan.y += e.key === 'ArrowUp' ? 25 : e.key === 'ArrowDown' ? -25 : 0
    }
  })
  window.addEventListener('resize', () => {
    world.resize()
    world.draw(world.time)
  })
}
