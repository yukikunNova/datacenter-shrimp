import { Art, dark, ink, light, metal, rand, round, slope, stamp } from './art.ts'
import { creature } from './creatures.ts'
import type { Rack, Tank } from './game.ts'

function run(a: Art, x: number, y: number, w: number, h: number, col: string, dir = 1) {
  for (let j = 0; j < w; j++) a.rect(x + j * dir, y + j * slope, 1, h, col)
}
const neon = ['#9675ff', '#5ad9ff', '#ff83d5', '#4dffbd', '#ffcf58']
export function rack(a: Art, x: number, y: number, r: Rack, t: number, boost: boolean) {
  const tone = boost ? '#ffa73e' : neon[r.level - 1]
  const frame = stamp('rack' + tone, 102, 111, (b) => {
    const x = 51,
      y = 88
    b.box(x, y, 23, 23, 5, [ink, '#101426', '#08091a'])
    b.box(x, y - 3, 22, 22, 4, metal)
    b.box(x, y - 6, 21, 21, 62, ['#7e82aa', '#282f51', '#181933'])
    b.box(x, y - 8, 20, 20, 56, ['#20254e', '#0b0e21', '#11132b'])
    for (const dir of [1, -1]) {
      const side = x - 40 * dir
      run(b, side, y - 63, 40, 1, '#49527d', dir)
      for (let j = 0; j < 7; j++) {
        const v = y - 60 + j * 7
        run(b, side + 2 * dir, v, 36, 6, dir === 1 ? '#353a5c' : '#242841', dir)
        run(b, side + 2 * dir, v, 35, 1, dir === 1 ? '#545d81' : '#303457', dir)
        if (dir === 1) {
          run(b, side + 5, v + 3, 19, 4, '#13162c')
          for (let k = 0; k < 6; k++) b.rect(side + 6 + k * 3, v + 4 + k * 1.33, 1, 2, '#35406e')
          run(b, side + 25, v + 12, 10, 3, '#0b1229')
          run(b, side + 26, v + 13, 2, 2, j % 2 ? '#a7ffff' : '#28ffd3')
          run(b, side + 30, v + 15, 4, 1, tone)
          run(b, side + 6, v + 3, 6, 1, j % 2 ? tone : '#7488ff')
        } else {
          run(b, side - 5, v + 3, 28, 4, ink, -1)
          run(b, side - 7, v + 5, j % 3 === 1 ? 10 : 23, 2, j % 3 === 2 ? '#6c72fc' : tone, -1)
          if (j % 3 === 1) run(b, side - 19, v + 10, 10, 2, '#3ebbea', -1)
        }
      }
      run(b, side, y - 11, 40, 1, dir === 1 ? '#464573' : '#2e2c58', dir)
      run(b, side + 3 * dir, y - 7, 34, 1, tone, dir)
      run(b, side + 2 * dir, y - 63, 36, 2, tone, dir)
      b.rect(side - 1, y - 65, 3, 60, '#282643')
      b.rect(side, y - 60, 1, 45, dir === 1 ? '#596399' : '#474477')
    }
    b.rect(x - 2, y - 46, 5, 56, '#35385f')
    b.rect(x, y - 46, 2, 56, '#22213d')
    b.rect(x - 2, y - 44, 1, 49, '#737eb8')
    b.box(x, y - 65, 22, 22, 4, ['#8385b0', '#444676', '#302b58'])
    b.box(x, y - 69, 20, 20, 1, ['#51587d', '#7980ae', '#69669b'])
    b.diamond(x, y - 70, 35, '#373c61')
    for (const u of [-10, 10])
      for (const v of [-10, 10]) {
        const cx = x + u + v,
          cy = y - 70 + (v - u) * slope
        b.oval(cx, cy, 11, 5, '#686d97')
        b.oval(cx, cy - 1, 11, 5, '#171831')
        b.oval(cx, cy - 1, 9, 4, '#353b66')
        for (let j = -3; j <= 3; j += 2) b.line(cx - 6, cy - 1 + j, cx + 6, cy - 1 + j, '#16192f')
        b.oval(cx, cy - 1, 2, 1, '#616a9a')
      }
    b.path([x - 43, y - 69, x, y - 88, x + 43, y - 69], '#aaaede')
    b.path([x - 43, y - 68, x, y - 49, x + 43, y - 68], '#8589c9')
    b.glow(x + 23, y - 28, 29, tone, 0.17)
    b.glow(x - 11, y - 26, 17, '#54aaff', 0.18)
  })
  a.image(frame, x - 51, y - 88)
  for (let i = 0; i < 7; i++) {
    if (Math.sin(t * 4.5 + r.id * 5 + i * 11) > 0.1)
      a.rect(x - 4, y - 43 + i * 7, 2, 2, i % 3 ? '#5afafc' : '#ffd47b')
    if (Math.sin(i * 23 + t * 2 + r.id) > 0) a.rect(x - 11, y - 46 + i * 7, 2, 1, '#fff4e5')
  }
  const k = round((t * 17 + r.id * 9) % 28)
  a.line(x + 7 + k, y - 46 - k * slope, x + 9 + k, y - 47 - k * slope, '#f6ecff', 2)
}

function glass(a: Art, tone: string) {
  const x = 41,
    y = 83
  a.oval(x, y, 35, 15, ink)
  a.rect(x - 35, y - 9, 71, 10, ink)
  for (const [dy, rx, ry, col] of [
    [1, 34, 13, '#303653'],
    [-1, 34, 13, '#596c9c'],
    [-3, 34, 14, '#1e2c4a'],
    [-6, 34, 14, tone],
    [-8, 34, 14, '#202951'],
    [-10, 34, 14, '#647bb2'],
    [-11, 32, 13, '#142449'],
  ] as const)
    a.oval(x, y + dy, rx, ry, col)
  const glass = a.gradient(x - 32, 0, x + 32, 0, [
    '#19ffff',
    '#008cc9',
    '#007dbd',
    '#163884',
    '#0d58ad',
    '#16bcde',
    '#87ffff',
  ])
  a.rect(x - 32, y - 57, 65, 47, glass)
  a.oval(x, y - 10, 32, 13, glass)
  a.rect(x - 30, y - 57, 61, 45, a.gradient(0, y - 56, 0, y - 9, ['#26dbfa', '#0dbcf6a0', '#1378ca00']))
  a.oval(x, y - 13, 30, 11, '#0672a3')
  a.oval(x, y - 14, 29, 10, '#1d94b2')
  const p = rand(882)
  for (let i = 0; i < 47; i++) {
    const u = (p() - 0.5) * 52,
      v = Math.sin(Math.acos(u / 26)) * 16 * (p() - 0.5)
    a.rect(x + u, y - 14 + v, 2 + p() * 2, 1, p() > 0.5 ? '#83ead5' : '#1269a7')
  }
  for (const i of [-23, -18, 16, 21, 24]) {
    const v = y - 10 - p() * 5
    for (let j = -1; j < 2; j++) {
      const h = 5 + round(p() * 9)
      a.line(x + i, v, x + i + j * 4, v - h, j === 0 ? '#13ebb6' : '#06bb9c', 2)
      a.rect(x + i + j * 4, v - h, 1, 3, '#8effb9')
    }
  }
  a.oval(x, y - 58, 32, 14, '#16faff')
  a.oval(x, y - 59, 31, 13, '#128aca')
  a.oval(x, y - 58, 30, 12, '#0cc4dd')
  a.oval(x, y - 58, 27, 10, '#149dcf')
  for (let i = 0; i < 22; i++) {
    const u = (p() - 0.5) * 45,
      v = Math.sin(Math.acos(u / 23)) * 18 * (p() - 0.5)
    a.rect(x + u, y - 58 + v, 2 + p() * 4, 1, '#5cfbfc')
  }
  for (const i of [-1, 1]) {
    a.rect(x + i * 32, y - 56, 1, 46, '#69ffff')
    a.rect(x + i * 31, y - 53, 1, 46, '#abffff')
    a.rect(x + i * 29, y - 48, 2, 27, '#a2ffff90')
    a.rect(x + i * 26, y - 43, 1, 10, '#bcffff')
    a.rect(x + i * 26, y - 31, 1, 3, '#dcffff')
    a.rect(x + i * 23, y - 43, 1, 24, '#afffff65')
    a.rect(x + i * 33, y - 5, 2, 5, '#7c93c8')
  }
  a.oval(x, y - 62, 34, 15, '#101f41')
  a.rect(x - 34, y - 65, 69, 4, '#233055')
  a.oval(x, y - 64, 34, 15, '#5073a0')
  a.oval(x, y - 65, 34, 15, '#b8ccee')
  a.oval(x, y - 65, 32, 14, '#728bbb')
  a.oval(x, y - 65, 29, 12, '#1b3666')
  a.oval(x, y - 64, 28, 11, '#25cfe8')
  a.oval(x, y - 64, 25, 9, '#13a6db')
  for (let i = 0; i < 16; i++) {
    const u = (p() - 0.5) * 40,
      v = Math.sin(Math.acos(u / 21)) * 15 * (p() - 0.5)
    a.rect(x + u, y - 64 + v, 2 + p() * 4, 1, '#63ffff')
  }
  a.rect(x - 6, y - 52, 13, 6, '#213451')
  a.rect(x - 4, y - 51, 9, 2, tone)
  a.rect(x - 9, y + 4, 19, 7, '#1a233d')
  a.rect(x - 7, y + 6, 15, 3, '#040f2c')
  a.glow(x, y - 34, 35, '#11efff', 0.1)
}
export function tank(
  a: Art,
  x: number,
  y: number,
  tank: Tank,
  t: number,
  supply: number,
  priority: boolean,
  boost = false,
) {
  const tone = supply < 0.99 ? '#ffab41' : priority ? '#ffc9ff' : boost ? '#ffda75' : '#52ffff'
  a.glow(x, y - 33, 57, '#06aadd', 0.34)
  a.image(
    stamp('tank' + tone, 83, 101, (b) => glass(b, tone)),
    x - 41,
    y - 83,
  )
  const life = creature(tank.species),
    phase = t + tank.id * 15
  // 個体数にかかわらず少数の代表個体で群れを描く。遠くの小さな個体を先に描画。
  for (let i = 0; i < 5; i++) {
    const angle = phase * (0.55 + i * 0.067) + i * 2.35
    const px = x + Math.sin(angle) * (i < 3 ? 22 : 18)
    const py = y + (i < 3 ? -39 : -15) + Math.sin(phase * 1.7 + i * 8) * 2
    a.c.save()
    a.c.globalAlpha = i < 3 ? 0.76 : 0.97
    a.c.translate(round(px), round(py))
    a.c.scale(Math.cos(angle) > 0 ? -1 : 1, 1)
    const size = 10 + 2 * (i % 2) + 2 * Math.floor(tank.progress * 2)
    a.c.drawImage(life, -size / 2, -Math.floor(size * 0.43), size, Math.round(size * 0.88))
    a.c.restore()
  }
  const cx = x + Math.sin(phase * 0.64) * 6
  const cy = y - 28 + Math.cos(phase * 1.37) * 2
  a.oval(cx, y - 11, 10, 2, '#03449280')
  a.c.save()
  a.c.translate(round(cx), round(cy))
  const size = 0.84 + Math.floor(tank.progress * 4) * 0.06
  a.c.scale((Math.cos(phase * 0.64) > 0.02 ? -1 : 1) * size, size)
  a.image(life, -16, -14)
  a.c.restore()
  for (let i = 0; i < 10; i++) {
    const u = (i % 2 ? 18 : -18) + Math.sin(i + phase) * 3 + Math.cos(i * 99) * 5
    const v = (phase * (5 + (i % 4)) + i * 14) % 34
    a.rect(x + u, y - 14 - v, 1, 2, '#b4ffff')
    if (i % 3 === 1) a.rect(x + u + 1, y - 14 - v, 1, 1, '#f5ffff')
  }
  a.rect(x - 7, y + 6, Math.max(1, tank.progress * 15), 3, tone)
  const j = (phase * 9) % 33
  a.rect(x - 18 + j, y - 63 + Math.sin(j * 0.9) * 2, 4, 1, '#e7ffff')
  if (priority) a.star(x + 23, y - 71, 4, '#ffce35')
  if (supply < 0.99) a.rect(x - 1, y - 51, 3, 2, '#fff1b5')
}

function mast(a: Art, x: number, y: number, t: number) {
  a.box(x, y, 4, 4, 12, metal)
  a.rect(x - 2, y - 34, 5, 23, '#161828')
  a.rect(x - 1, y - 35, 2, 23, '#9e9ebd')
  a.rect(x, y - 50, 1, 16, '#b2abdf')
  for (let v = 0; v < 3; v++) {
    a.rect(x - 6 + v, y - 29 - v * 5, 13 - v * 2, 2, '#464b77')
    a.rect(x - 6 + v, y - 29 - v * 5, 12 - v * 2, 1, '#9aa3cd')
  }
  a.rect(x - 1, y - 52, 3, 4, '#ff5357')
  if (t % 2 < 1.25) {
    a.glow(x, y - 51, 11, '#ff373d', 0.92)
    a.rect(x, y - 52, 1, 2, '#fff1aa')
  }
}
export function station(a: Art, x: number, y: number, t: number) {
  a.box(x, y, 25, 23, 9, dark)
  a.box(x, y - 9, 23, 21, 26, metal)
  for (let i = 0; i < 7; i++) run(a, x - 39, y - 29 + i * 3, 23, 2, '#101427')
  a.box(x, y - 35, 24, 22, 4, light)
  a.box(x, y - 39, 22, 20, 1, dark)
  mast(a, x - 22, y - 40, t)
  a.box(x + 6, y - 42, 12, 12, 9, metal)
  // 屋上のネオンサイン
  const d = round(Math.sin(t * 2) * 1.5)
  a.rect(x - 9, y - 68, 4, 22, '#151b31')
  a.rect(x + 19, y - 68, 4, 22, '#171d38')
  a.rect(x - 8, y - 68, 1, 22, '#6585b3')
  a.rect(x + 20, y - 68, 1, 22, '#6585b3')
  a.rect(x - 17, y - 87 + d, 46, 32, ink)
  a.rect(x - 19, y - 85 + d, 50, 28, ink)
  a.rect(x - 16, y - 85 + d, 44, 28, '#fb6d62')
  a.rect(x - 17, y - 84 + d, 46, 26, '#fb6d62')
  a.rect(x - 15, y - 83 + d, 42, 24, '#351833')
  a.image(creature(0), x - 10, y - 85 + d)
  a.glow(x + 6, y - 71 + d, 35, '#ff483b', 0.36)
  for (let i = 0; i < 4; i++) a.rect(x + 23 + i * 5, y - 26 - i * 2, 3, 8, i % 2 ? '#45ecff' : '#428edb')
}
export function generator(a: Art, x: number, y: number, t: number, boost: boolean) {
  a.box(x, y, 20, 20, 7, dark)
  a.box(x, y - 7, 18, 18, 22, metal)
  for (const d of [-1, 1])
    for (let i = 0; i < 7; i++) {
      a.rect(x + (6 + i * 4) * d, y - 16 - i * 1.78, 2, 14, '#1b1830')
      a.rect(x + (6 + i * 4) * d, y - 15 - i * 1.78, 1, 10, '#ff7d23')
    }
  a.box(x, y - 29, 20, 20, 4, light)
  a.oval(x, y - 35, 22, 10, ink)
  for (let i = 0; i < 3; i++) {
    a.oval(x, y - 36 - i * 5, 20, 9, '#fa5419')
    a.oval(x, y - 37 - i * 5, 20, 9, '#ffde70')
    a.oval(x, y - 39 - i * 5, 20, 9, '#3e3450')
    a.oval(x, y - 40 - i * 5, 20, 9, '#151732')
  }
  const f = round(Math.sin(t * 2.2) * 3)
  a.glow(x, y - 53, 44, '#ff6718', boost ? 1 : 0.53)
  const col = boost ? '#ffec64' : '#ff892c'
  a.poly([x, y - 82 + f, x + 13, y - 63 + f, x, y - 48 + f, x - 13, y - 63 + f], col)
  a.poly([x, y - 80 + f, x, y - 50 + f, x - 11, y - 63 + f], '#ffcf50')
  a.poly([x, y - 80 + f, x, y - 62 + f, x - 11, y - 63 + f], '#fff5a3')
  a.glow(x, y - 63 + f, 23, '#ff8c24', 0.75)
  for (let j = 0; j < 10; j++) {
    const z = (t * 14 + j * 7.7) % 42
    a.rect(x + Math.sin(j * 42) * 17, y - 45 - z, 1, (j % 3) + 1, z > 33 ? '#ff6333' : '#ffe47f')
  }
}
