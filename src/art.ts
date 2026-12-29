import { DY, DX } from './projection.ts'

export type Color = string | CanvasGradient
export const round = Math.round
export const slope = DY / DX
export const ink = '#07091e'
export const metal = ['#586384', '#363957', '#22253e'] as const
export const light = ['#a6b2ce', '#676e91', '#414768'] as const
export const dark = ['#323850', '#1a1c35', '#101226'] as const
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  return canvas
}
export function rand(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function blend(a: string, b: string, t: number) {
  const c = (n: number) =>
    round(parseInt(a.slice(n, n + 2), 16) * (1 - t) + parseInt(b.slice(n, n + 2), 16) * t)
      .toString(16)
      .padStart(2, '0')
  return '#' + c(1) + c(3) + c(5)
}
// 辺を整数の走査線で塗り、斜めの面を拡大してもドットの輪郭を残す。
export class Art {
  c: CanvasRenderingContext2D
  constructor(canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!
    this.c.imageSmoothingEnabled = false
  }
  rect(x: number, y: number, w: number, h: number, color: Color) {
    this.c.fillStyle = color
    this.c.fillRect(round(x), round(y), round(w), round(h))
  }
  line(x: number, y: number, u: number, v: number, color: Color, size = 1) {
    const n = Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v), 1))
    this.c.fillStyle = color
    for (let i = 0; i <= n; i++)
      this.c.fillRect(round(x + ((u - x) * i) / n), round(y + ((v - y) * i) / n), size, size)
  }
  path(points: number[], color: Color, size = 1) {
    for (let i = 0; i + 3 < points.length; i += 2)
      this.line(points[i], points[i + 1], points[i + 2], points[i + 3], color, size)
  }
  poly(points: number[], color: Color) {
    const ys = points.filter((_, i) => i % 2)
    const min = Math.min(...ys),
      max = Math.max(...ys)
    this.c.fillStyle = color
    for (let y = round(min); y < round(max); y++) {
      const row = y + 0.5
      let l = Infinity,
        r = -Infinity
      for (let j = 0; j < points.length; j += 2) {
        const k = (j + 2) % points.length
        const a = points[j + 1],
          b = points[k + 1]
        if (a > row === b > row) continue
        const xx = points[j] + ((row - a) * (points[k] - points[j])) / (b - a)
        l = Math.min(l, xx)
        r = Math.max(r, xx)
      }
      if (r >= l) this.c.fillRect(round(l), y, round(r) - round(l), 1)
    }
  }
  oval(x: number, y: number, rx: number, ry: number, color: Color) {
    this.c.fillStyle = color
    for (let i = -ry; i <= ry; i++) {
      const dx = round(rx * Math.sqrt(1 - (i * i) / ((ry + 0.2) * (ry + 0.2))))
      this.c.fillRect(round(x) - dx, round(y) + i, dx * 2 + 1, 1)
    }
  }
  glow(x: number, y: number, r: number, color: string, a = 0.5, aspect = 1) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.scale(1, aspect)
    const f = c.createRadialGradient(0, 0, 0, 0, 0, r)
    f.addColorStop(0, color)
    f.addColorStop(1, color + '00')
    c.fillStyle = f
    c.globalAlpha *= a
    c.globalCompositeOperation = 'lighter'
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
  }
  gradient(x: number, y: number, u: number, v: number, colors: string[]) {
    const g = this.c.createLinearGradient(x, y, u, v)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  diamond(x: number, y: number, r: number, fill: Color) {
    const h = r * slope
    this.poly([x - r, y, x, y - h, x + r, y, x, y + h], fill)
  }
  box(x: number, y: number, w: number, d: number, h: number, colors: readonly Color[]) {
    const l = x - w - d,
      r = x + w + d,
      f = x + w - d,
      b = x - w + d
    const dy = (w - d) * slope,
      hy = (w + d) * slope
    this.poly([l, y - dy, l, y - dy - h, f, y + hy - h, f, y + hy], colors[1])
    this.poly([r, y + dy, r, y + dy - h, f, y + hy - h, f, y + hy], colors[2])
    this.poly([l, y - dy - h, b, y - hy - h, r, y + dy - h, f, y + hy - h], colors[0])
  }
  star(x: number, y: number, r: number, col: string) {
    this.rect(x - r, y, 2 * r + 1, 1, col)
    this.rect(x, y - r, 1, 2 * r + 1, col)
    if (r >= 3) this.rect(x - 1, y - 1, 3, 3, col)
    this.rect(x, y, 1, 1, '#ffffff')
  }
  sprite(lines: string[], pal: Record<string, string>, x: number, y: number, scale = 1, flip = false) {
    for (const [j, row] of lines.entries()) {
      for (let i = 0; i < row.length; i++) {
        const color = pal[row[i]]
        if (color) this.rect(x + (flip ? -i : i) * scale, y + j * scale, scale, scale, color)
      }
    }
  }
  image(image: HTMLCanvasElement, x: number, y: number) {
    this.c.drawImage(image, round(x), round(y))
  }
}
const cache = new Map<string, HTMLCanvasElement>()
export function stamp(key: string, w: number, h: number, draw: (art: Art) => void) {
  let canvas = cache.get(key)
  if (!canvas) {
    canvas = surface(w, h)
    draw(new Art(canvas))
    cache.set(key, canvas)
  }
  return canvas
}
