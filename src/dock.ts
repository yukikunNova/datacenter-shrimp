import { Art, dark, ink, light, metal, round, slope, stamp } from './art.ts'
import { creature } from './creatures.ts'

export function baseTile(a: Art, x: number, y: number, style: number) {
  const canvas = stamp('tile' + style, 112, 54, (b) => {
    const x = 56,
      y = 27
    b.diamond(x, y, 55, '#191c32')
    b.diamond(x, y - 1, 53, '#575e7c')
    b.diamond(x, y, 52, ['#343958', '#393f5e', '#39425e', '#353c5a'][style])
    b.diamond(x, y, 47, '#252c49')
    b.diamond(x, y, 45, '#414965')
    b.diamond(x, y, 42, '#353d59')
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        b.rect(x + u * 24 - 1, y + v * 10, 2, 1, '#8792ae')
        b.rect(x + u * 24 - 1, y + v * 10 + 1, 2, 1, '#151935')
        b.rect(x + u * 12 - 1, y + v * 17, 2, 1, '#78819d')
      }
    for (let j = 0; j < 4; j++) b.line(x - 30 + j * 3, y - 3 + j, x - 23 + j * 3, y - 6 + j, '#1a233d')
  })
  a.image(canvas, x - 56, y - 27)
}
function wallTile(a: Art, style: number) {
  const top = 5
  for (let i = 0; i < 54; i++) {
    const y = top + round(slope * i)
    a.rect(i, y, 1, 33, '#07091c')
    a.rect(i, y + 1, 1, 3, '#666c91')
    a.rect(i, y + 4, 1, 2, '#2b3353')
    a.rect(i, y + 7, 1, 19, '#202641')
    a.rect(i, y + 27, 1, 2, '#30345a')
    if (i > 3 && i < 51) {
      a.rect(i, y + 8, 1, 16, '#0d1226')
      a.rect(i, y + 9, 1, 2, '#424461')
      a.rect(i, y + 11, 1, 9, '#2a2b4a')
      a.rect(i, y + 23, 1, 1, '#5b557d')
      a.rect(i, y + 29, 1, 2, style % 2 ? '#413782' : '#584994')
    }
    if (i >= 7 && i <= 46) {
      a.rect(i, y + 2, 1, 1, style === 2 ? '#66ffef' : '#9b9fff')
      if (style === 1 || style === 3) {
        a.rect(i, y + 11, 1, 9, i % 4 < 2 ? '#0b1128' : '#383d61')
        if (i > 34 && i < 44) a.rect(i, y + 13, 1, 4, i % 3 ? '#ffac45' : '#7c5246')
      } else {
        a.rect(i, y + 13, 1, 6, '#070f23')
        a.rect(i, y + 15, 1, 2, style === 2 ? '#57e5ff' : '#a08cff')
        if (i % 11 === 0) a.rect(i, y + 12, 2, 7, '#313a67')
      }
    }
  }
  a.glow(24, 32, 27, style === 2 ? '#00bdfa' : '#7548ff', 0.22, 0.47)
}
export function wall(a: Art, x: number, y: number, dir: number, style: number) {
  a.c.save()
  a.c.translate(round(x), round(y))
  a.c.scale(dir, 1)
  a.image(
    stamp('wall' + style, 54, 64, (b) => wallTile(b, style)),
    0,
    -5,
  )
  if (dir === -1) a.poly([0, 0, 54, 24, 54, 57, 0, 33], '#080c2740')
  a.c.restore()
}
export function thruster(a: Art, x: number, y: number, t: number) {
  const power = round(Math.sin(t * 6) * 2)
  a.glow(x, y + 17, 38, '#4644ff', 0.68, 1.27)
  a.poly(
    [x - 9, y + 8, x + 9, y + 8, x + 4, y + 52 + power, x - 4, y + 52 + power],
    a.gradient(x, y + 11, x, y + 50, ['#54bdff', '#5825fd70', '#6e12ee00']),
  )
  a.oval(x, y + 13, 10, 5, '#7fa8ff')
  for (let i = 3; i >= 0; i--) {
    a.oval(x, y + i * 4, 11, 5, i % 2 ? '#272955' : '#16162e')
    a.oval(x, y + i * 4 - 1, 11, 5, i % 2 ? '#4a4b78' : '#3f3e6d')
  }
  a.glow(x, y + 16, 15, '#4361ff', 0.9)
}
export function rail(a: Art, x: number, y: number, dir: number, lit: boolean) {
  for (const h of [6, 11]) {
    a.line(x, y - h, x + 54 * dir, y + 24 - h, '#161a30', 2)
    a.line(x, y - h, x + 54 * dir, y + 24 - h, '#777ca7')
  }
  for (let i = 0; i <= 2; i++) {
    const u = x + dir * i * 27,
      v = y + i * 12
    a.rect(u - 1, v - 12, 3, 13, '#1e243e')
    a.rect(u - 1, v - 12, 1, 13, '#9496b7')
  }
  if (lit) beacon(a, x, y)
}
export function beacon(a: Art, x: number, y: number) {
  a.box(x, y, 3, 3, 6, dark)
  a.rect(x - 2, y - 12, 5, 7, '#ff6135')
  a.rect(x - 1, y - 12, 3, 6, '#ffe279')
  a.glow(x, y - 10, 13, '#ff662b', 0.75)
}
export function pipes(a: Art, pts: number[], t: number, hot: boolean) {
  const outer = hot ? '#ff6339' : '#1673b7'
  a.path(pts, ink, 7)
  a.path(
    pts.map((k) => k + 1),
    outer,
    5,
  )
  a.path(
    pts.map((k) => k + 2),
    hot ? '#ffbc47' : '#42f4ff',
    2,
  )
  for (let i = 0; i < pts.length - 2; i += 2) {
    const x = pts[i],
      y = pts[i + 1],
      dx = pts[i + 2] - x,
      dy = pts[i + 3] - y
    const n = Math.max(1, round(Math.hypot(dx, dy) / 30))
    for (let j = 0; j < n; j++) {
      const k = ((t * 1.25 + j) % n) / n
      const u = x + k * dx + 3,
        v = y + k * dy + 2
      a.glow(u, v, 14, hot ? '#ff601d' : '#238ee8', 0.67)
      a.rect(u - 1, v, 3, 2, '#fffcc9')
    }
    a.box(x + 3, y + 5, 3, 3, 6, metal)
    a.rect(x + 1, y + 1, 4, 2, hot ? '#ffad33' : '#1bdeff')
  }
}
export function road(a: Art, x: number, y: number, dir: number) {
  a.c.save()
  a.c.translate(round(x), round(y))
  a.c.scale(dir, 1)
  const t = stamp('road', 112, 56, (b) => {
    b.diamond(56, 28, 55, '#272c46')
    for (const d of [-1, 1]) {
      const side = 56 + d * 27
      b.line(side - 26, 28 + d * 12 + 12, side + 26, 28 + d * 12 - 12, '#777e97', 2)
      b.line(side - 24 - d * 4, 28 + d * 10 + 11, side + 24 - d * 4, 28 + d * 10 - 11, '#f2b84c')
    }
    for (let i = -1; i < 2; i++) {
      b.line(51 + i * 18, 30 - i * 8, 60 + i * 18, 26 - i * 8, '#c9c6c5', 2)
    }
  })
  a.image(t, -56, -28)
  a.c.restore()
}
export function crate(a: Art, x: number, y: number, d = 6) {
  a.box(x, y, d, d, d * 2, ['#f1ab59', '#b5673b', '#874137'])
  a.box(x, y - d * 2, d - 1, d - 1, 1, ['#e09248', '#ffbd64', '#fead53'])
  a.rect(x - d, y - d, 3, 3, '#ffe2b0')
  a.rect(x + d - 2, y - d, 1, d, '#492644')
}
export function depot(a: Art, x: number, y: number) {
  a.box(x, y, 18, 19, 4, dark)
  for (let i = 0; i < 4; i++) {
    a.line(x - 24 + i * 6, y - 10 + i * 2, x - 24 + i * 6, y - 4 + i * 2, '#edb64b', 3)
  }
  crate(a, x + 5, y - 9, 9)
  crate(a, x - 13, y - 3, 8)
  crate(a, x + 6, y + 3, 7)
  crate(a, x + 4, y - 27, 7)
}
export function computer(a: Art, x: number, y: number, t: number) {
  a.box(x, y, 15, 10, 10, metal)
  a.box(x, y - 10, 16, 11, 3, light)
  a.box(x + 3, y - 14, 10, 4, 16, dark)
  a.poly([x - 8, y - 31, x + 11, y - 23, x + 11, y - 11, x - 8, y - 19], '#3193b3')
  for (let i = 0; i < 4; i++) {
    a.line(x - 6, y - 28 + i * 2, x - 3 + i * 3, y - 27 + i * 3, '#7bffff')
  }
  a.glow(x, y - 21, 15, '#22e7ff', 0.43 + Math.sin(t * 4) * 0.15)
  a.box(x - 6, y - 11, 7, 3, 2, dark)
}
export function worker(a: Art, x: number, y: number, t: number, flip: boolean) {
  const step = round(t * 4) % 2
  const v = y - step
  a.oval(x, y, 9, 3, '#0b112da0')
  a.c.save()
  a.c.translate(round(x), round(v))
  a.c.scale(flip ? -1 : 1, 1)
  for (let i = -1; i <= 1; i += 2) {
    const k = i * 4 - 2 + i * step
    a.rect(k, -5, 5, 5, ink)
    a.rect(k, -5, 4, 3, '#aab4d1')
  }
  a.rect(-7, -16, 13, 12, ink)
  a.rect(-6, -13, 11, 8, '#e1eafa')
  a.rect(-8, -15, 5, 10, '#717d9b')
  a.rect(-8, -13, 4, 2, '#fe9b2f')
  a.rect(-5, -9, 11, 2, '#ff6d39')
  a.rect(-5, -12, 3, 6, '#a3abc6')
  a.rect(-4, -11, 3, 4, '#fff6db')
  a.oval(0, -19, 9, 8, ink)
  a.oval(0, -19, 8, 7, '#b7c4df')
  a.oval(0, -20, 7, 6, '#f5ffff')
  a.oval(3, -19, 6, 5, '#35344f')
  a.oval(3, -19, 5, 4, '#12234b')
  a.rect(1, -20, 1, 3, '#25fbff')
  a.rect(6, -20, 1, 3, '#25fbff')
  a.rect(-8, -20, 3, 4, '#f7833a')
  a.rect(0, -23, 4, 1, '#659dd3')
  a.c.restore()
}
export function truck(a: Art, x: number, y: number, side: number, t: number, species = 0) {
  a.c.save()
  a.c.translate(round(x), round(y))
  a.c.scale(side, 1)
  // 荷台は道路と同じ軸。奥から手前へ進む。
  const canvas = stamp('truck', 126, 102, (b) => {
    const x = 62,
      y = 70
    b.box(x, y, 19, 38, 1, ['#090d20b0', ink, ink])
    b.box(x, y - 4, 17, 36, 7, dark)
    b.box(x + 12, y - 11, 18, 25, 29, ['#fff8e8', '#acb6d3', '#d3d5e6'])
    b.box(x + 12, y - 14, 18, 25, 3, ['#ffaf77', '#ea7346', '#ed5b3d'])
    b.box(x + 12, y - 38, 18, 25, 2, ['#fffff4', '#bacbe4', '#f1eff5'])
    b.line(x + 7, y - 20, x + 53, y - 40, '#fdfcff')
    for (let i = 0; i < 4; i++)
      b.line(x + 9 + i * 11, y - 21 - i * 5, x + 17 + i * 11, y - 25 - i * 5, '#9ca3be')
    b.line(x + 26, y - 44, x + 49, y - 55, '#adb6da')
    for (let i = 0; i < 3; i++) b.line(x + 41 + i * 3, y - 43 - i, x + 41 + i * 3, y - 34 - i, '#d7daee')
    b.rect(x + 4, y - 26, 2, 15, '#b3beda')
    b.box(x - 26, y - 10, 17, 11, 15, ['#f9a65b', '#e34d2d', '#ff7943'])
    b.box(x - 24, y - 25, 16, 10, 12, ['#fd8444', '#203453', '#14223f'])
    b.box(x - 24, y - 37, 17, 11, 3, ['#ffaf62', '#e95d32', '#f88145'])
    b.line(x - 47, y - 36, x - 21, y - 24, '#61bbd3', 3)
    b.line(x - 41, y - 31, x - 43, y - 27, '#4c869d', 3)
    b.line(x - 22, y - 23, x - 22, y - 17, '#ff9339', 3)
    b.line(x - 14, y - 24, x - 6, y - 27, '#4198ca', 3)
    b.line(x - 53, y - 20, x - 23, y - 7, '#fffbd2', 2)
    b.line(x - 52, y - 14, x - 22, y - 1, ink, 4)
    for (const u of [-50, -29]) b.rect(x + u, y - 17 + (u + 50) * slope, 6, 4, '#fffaa4')
    for (let i = 0; i < 3; i++) b.line(x - 42, y - 15 + 2 * i, x - 33, y - 11 + 2 * i, '#482443')
    for (const i of [-11, 19, 36]) {
      const cy = y + 10 - i * slope
      b.oval(x + i, cy, 7, 8, ink)
      b.oval(x + i + 1, cy, 4, 5, '#656681')
      b.oval(x + i + 1, cy, 2, 3, '#b3bad0')
    }
    b.glow(x - 48, y - 15, 13, '#ffb747', 0.55)
  })
  a.image(canvas, -62, -70)
  a.image(creature(species), 14, -42)
  a.rect(49, -36, 3, 4, t % 1 < 0.5 ? '#ff5030' : '#ffcca3')
  a.c.restore()
}
