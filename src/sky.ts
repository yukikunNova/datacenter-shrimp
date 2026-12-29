import { Art, rand, round, stamp, surface } from './art.ts'

function planet(a: Art, x: number, y: number, r: number) {
  a.glow(x - 3, y - 4, r * 1.6, '#5143f2', 0.34)
  // 斜めの輪は手前と奥で分割
  function ring(front: boolean) {
    for (const [k, color] of [
      [1.87, '#28235e'],
      [1.78, '#5943a6'],
      [1.72, '#9771ce'],
      [1.66, '#7659c8'],
      [1.57, '#393179'],
      [1.47, '#504690'],
    ] as const) {
      for (let i = -r * k; i < r * k; i += 0.25) {
        const l = Math.sqrt(Math.max(0, 1 - (i / (r * k)) ** 2)) * r * 0.29 * (front ? 1 : -1)
        a.rect(x + i, y + l - i * 0.32, 1, front ? 2 : 1, color)
      }
    }
  }
  ring(false)
  const p = rand(728),
    palette = [
      '#aea4f2',
      '#8874da',
      '#655acd',
      '#5447ad',
      '#3d338e',
      '#312865',
      '#211c4d',
      '#1c173e',
      '#131432',
      '#10102c',
    ]
  for (let j = -r; j <= r; j++) {
    const width = round(Math.sqrt(r * r - j * j))
    for (let i = -width; i <= width; i++) {
      const h = Math.cos((j + i * 0.31) * 0.42) + Math.sin((j + i * 0.31) * 0.96)
      const k =
        ((i * 0.46 + j * 0.74) / r + 0.78) * 4 +
        Math.sqrt(Math.max(0, 1 - (i * i + j * j) / (r * r))) * 1.7 +
        h * 0.53
      a.rect(x + i, y + j, 1, 1, palette[Math.max(0, Math.min(9, Math.floor(k + p() * 0.4)))])
    }
  }
  ring(true)
}
export function background(w: number, h: number) {
  const c = surface(w, h),
    a = new Art(c)
  a.rect(0, 0, w, h, a.gradient(0, 0, 0, h, ['#040510', '#090c22', '#080a1e', '#030410']))
  const p = rand(1749)
  a.glow(w * 0.5, h * 0.49, w * 0.55, '#152660', 0.32, 0.65)
  for (let i = 0; i < 78; i++) {
    const x = p() * w,
      y = h * (0.82 - (x / w) * 0.59 + (p() - 0.5) * 0.25 + Math.sin((x / w) * 10) * 0.06)
    const r = (0.03 + p() * 0.11) * w
    a.glow(x, y, r, i % 2 ? '#172070' : '#420e5d', 0.095, 0.6)
  }
  for (let i = 0; i < w * h * 0.0052; i++) {
    const x = p() * w,
      y = p() * h
    const mag = p()
    const color = mag < 0.62 ? '#2b3151' : mag < 0.88 ? '#4a5688' : mag < 0.98 ? '#899bd6' : '#e0ebff'
    if (mag > 0.985) {
      a.glow(x, y, 6, '#6562ff', 0.42)
      a.star(x, y, i % 3 ? 1 : 2, color)
    } else a.rect(x, y, 1, 1, color)
  }
  const radius = round(Math.min(32, w * 0.031, h * 0.058))
  if (radius >= 8) planet(a, w * 0.867, h * (w < h ? 0.297 : 0.237), radius)
  if (w > h) {
    const moon = stamp('moon', 43, 41, (b) => {
      b.oval(21, 20, 15, 15, '#2e3862')
      b.oval(24, 22, 15, 15, '#171c38')
      b.oval(27, 23, 13, 14, '#101329')
      b.oval(13, 12, 3, 2, '#191b35')
      b.oval(12, 22, 3, 3, '#12152f')
      b.oval(19, 24, 2, 2, '#191c37')
    })
    a.image(moon, w * 0.082 - 21, h * 0.665 - 20)
  }
  return c
}
export function flicker(a: Art, t: number) {
  const { width: w, height: h } = a.c.canvas
  const p = rand(3721)
  for (let i = 0; i < (w * h) / 14500; i++) {
    const x = p() * w,
      y = p() * h
    const phase = Math.sin(i * 5.4 + t * 1.4)
    a.c.globalAlpha = 0.57 + phase * 0.38
    a.star(x, y, phase > 0.5 ? 2 : 1, i % 2 ? '#a998ff' : '#88c5ff')
  }
  a.c.globalAlpha = 1
  const s = t % 14
  if (s > 12) {
    const x = round((0.41 - (s - 12) * 0.21) * w),
      y = round(h * (0.08 + (s - 12) * 0.16))
    a.line(x, y, x + 43, y - 15, a.gradient(x, y, x + 43, y - 15, ['#e2edff', '#774dff00']))
    a.star(x, y, 1, '#ffe0f2')
  }
}
