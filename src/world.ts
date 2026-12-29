import { robotSprite } from './icons.ts'
import { Art, ink, round, light, dark, surface } from './art.ts'
import {
  baseTile,
  wall,
  thruster,
  pipes,
  rail,
  beacon,
  worker,
  road,
  truck,
  crate,
  depot,
  computer,
} from './dock.ts'
import { generator, rack, station, tank } from './buildings.ts'
import { background, flicker } from './sky.ts'
import {
  DX,
  DY,
  STEP,
  center,
  visibleRow,
  point,
  project,
  supports,
  hit,
  type Target,
  type XY,
} from './projection.ts'
import { cargo as cargoSpecies, allocate, PERIOD, type Kind, type Game, type Care } from './game.ts'

type Event = { kind: Kind; id: number; type: Care | 'build'; start: number; auto: boolean }
export class World {
  canvas: HTMLCanvasElement
  a: Art
  sky: HTMLCanvasElement
  g: Game
  view = 0
  floor = 1
  zoom = 1
  pan = { x: 0, y: 0 }
  targets: Target[] = []
  origin = { x: 0, y: 0 }
  express = false
  pin?: number
  mode?: Kind
  hover?: Target
  events: Event[] = []
  truckPos = { x: 0, y: 0 }
  w = 1
  h = 1
  scale = 1
  time = 0
  festivalAt = -20
  rainbow = false
  constructor(c: HTMLCanvasElement, g: Game) {
    this.canvas = c
    this.a = new Art(c)
    this.g = g
    this.sky = surface(1, 1)
    this.resize()
  }
  resizePhoto() {
    this.sky = background(this.w, this.h)
  }
  resize() {
    const { width: w, height: h } = this.canvas.getBoundingClientRect()
    if (!w || !h) return
    const narrow = w < 530 || (w < 660 && h > 560)
    const aspect = w / h
    const freeH = h - (narrow ? 245 : h < 560 ? 135 : 182)
    this.scale =
      Math.max(
        0.54,
        Math.min((w - (narrow ? 10 : 140)) / 521, freeH / (373 + Math.min(2, this.floor - 1) * STEP)),
      ) * this.zoom
    this.w = Math.ceil(w / this.scale)
    this.h = Math.ceil(h / this.scale)
    this.canvas.width = this.w
    this.canvas.height = this.h
    this.a.c.imageSmoothingEnabled = false
    this.sky = background(this.w, this.h)
    this.origin = { x: this.w / 2, y: this.h * (narrow ? 0.52 : aspect > 2 ? 0.48 : 0.487) }
  }
  focus(x: number, z: number, h: number) {
    const q = project({ x, z, h }, this.view)
    const ctr = center(this.g, this.floor, this.view)
    this.pan = { x: ctr.x - q.x, y: ctr.y - q.y + 22 }
  }
  home() {
    this.zoom = 1
    this.pan = { x: 0, y: 0 }
    this.resize()
  }
  turn() {
    this.view = (this.view + 1) % 4
    this.pan = { x: 0, y: 0 }
  }
  select(x: number, y: number) {
    const rect = this.canvas.getBoundingClientRect()
    return hit(
      this.targets,
      ((x - rect.left) * this.w) / rect.width,
      ((y - rect.top) * this.h) / rect.height,
      this.mode,
    )
  }
  effect(kind: Kind, id: number, type: Event['type'], auto = false) {
    this.events.push({ id, kind, type, start: this.time, auto })
  }
  draw(time: number, sub = 0) {
    this.time = time
    const { g, a, w, h, view, floor } = this
    const ctr = center(g, floor, view)
    const ox = round(this.origin.x - ctr.x + this.pan.x),
      oy = round(this.origin.y - ctr.y + this.pan.y)
    const pos = (x: number, z: number, alt = 0) => {
      const pt = project({ x, z, h: alt }, view)
      return { x: round(pt.x + ox), y: round(pt.y + oy) }
    }
    const visible = ({ x, y }: XY) => x >= -95 && x <= w + 95 && y >= -95 && y <= h + 135
    a.image(this.sky, 0, 0)
    flicker(a, time)
    const boost = g.boost > 0
    if (boost) {
      // ブースト時は宇宙に色の輪を重ねる
      const colors = ['#fe4287', '#ffaf4b', '#fff271', '#50ffce', '#6590ff', '#bb6bff']
      for (let k = 0; k < 6; k++) {
        const r = ((time * 60 + k * 32) % 192) + 98
        a.c.globalAlpha = 0.36 * (1 - (r - 98) / 192)
        for (let j = 0; j < 100; j++) {
          const angle = j * 0.06283 + time * 0.07
          a.rect(w * 0.5 + Math.cos(angle) * r, h * 0.5 + Math.sin(angle) * r * 0.52, 2, 2, colors[k])
        }
      }
      a.c.globalAlpha = 1
      a.glow(w * 0.5, h * 0.5, Math.min(w, h) * 0.57, '#f91272', 0.38)
      for (let j = 0; j < 75; j++)
        a.star((j * 721) % w, h - ((time * 44 + j * 57) % h), 1, j % 2 ? '#ffb64f' : '#e571fa')
    }
    this.targets = []
    this.events = this.events.filter((e) => time < e.start + 2)
    const off = pos(2.2, 1.5)
    const vertices = (x: number, z: number, alt = 0) => [
      pos(x - 0.5, z - 0.5, alt),
      pos(x + 0.5, z - 0.5, alt),
      pos(x + 0.5, z + 0.5, alt),
      pos(x - 0.5, z + 0.5, alt),
    ]
    function border(x: number, z: number, style: number, sides: boolean[], stage: number) {
      const v = vertices(x, z)
      for (let i = 0; i < 4; i++) {
        if (!sides[i]) continue
        const u = v[i],
          n = v[(i + 1) % 4]
        const front = n.x < u.x
        const [p, q] = u.y < n.y ? [u, n] : [n, u]
        const d = q.x > p.x ? 1 : -1
        if (front && stage === 0) {
          if (style === 2) thruster(a, p.x + 27 * d, p.y + 37, time)
          wall(a, p.x, p.y, d, style)
        }
        if (!front && stage === 1 && x !== 4.4) rail(a, p.x, p.y, d, style % 2 === 0)
        if (front && stage === 2 && style === 2 && x !== 4.4) beacon(a, p.x, p.y)
      }
    }
    const extra = 2 * (g.farms - 1)
    const maxZ = visibleRow(ox, oy, w, h, view)
    const range = Math.ceil(Math.max(h / DY, w / DX)) + 11
    const pads: { x: number; z: number; pt: XY; style: number; sides: boolean[] }[] = []
    for (let z = Math.max(-extra, maxZ - range); z <= Math.min(3, maxZ + range); z++) {
      const xs = z >= 0 ? [0, 1, 1.6, 2.4, 3.4, 4.4] : [2.4, 3.4, 4.4]
      for (const x of xs) {
        const pt = pos(x, z)
        if (!visible(pt)) continue
        const sides = [z === -extra || (z === 0 && x < 2), x === 4.4, z === 3, x === xs[0]]
        pads.push({ x, z, pt, sides, style: Math.abs(round(x + 4) - z) % 4 })
      }
    }
    pads.sort((a, b) => a.pt.y - b.pt.y)
    if (visible(off)) {
      a.glow(off.x, off.y + 70, 245, '#3031bc', 0.38, 0.56)
      for (const k of [-1, 1]) a.glow(off.x + k * 115, off.y, 133, k === -1 ? '#6638d0' : '#1f6dae', 0.26)
    }
    for (const { x, z, style, sides } of pads) border(x, z, style, sides, 0)
    for (const { x, pt, style } of pads) {
      if (x === 4.4) road(a, pt.x, pt.y, view % 2 ? -1 : 1)
      else baseTile(a, pt.x, pt.y, style)
    }
    for (const { x, z, style, sides } of pads) border(x, z, style, sides, 1)
    const items: { depth: number; render: () => void }[] = []
    const add = (p: XY, render: () => void, zBias = 0) => {
      if (visible(p)) items.push({ depth: p.y + zBias, render })
    }
    const run = (coords: number[][], hot = true) => {
      if (!coords.some(([x, z]) => visible(pos(x, z)))) return
      const sequence = coords.flatMap(([x, z]) => {
        const pt = pos(x, z)
        return [pt.x - 3, pt.y - 6]
      })
      pipes(a, sequence, time * (boost ? 2 : 1), hot)
    }
    run([
      [0, 0.55],
      [1.72, 0.55],
      [1.72, 3.3],
      [1.08, 3.3],
    ])
    run([
      [1.72, 2.55],
      [3.9, 2.55],
      [3.9, 0.12],
    ])
    run([
      [1.72, 1.54],
      [3.42, 1.54],
    ])
    run([
      [1.72, 0.55],
      [3.44, 0.55],
    ])
    run(
      [
        [3.36, 3],
        [3.81, 3],
        [3.81, 0.15],
      ],
      false,
    )
    for (const { x, z } of pads)
      if (z < 0 && x === 2.4)
        run([
          [1.96, z + 1],
          [1.96, z],
          [3.4, z],
        ])
    const addTarget = (p: XY, kind: Target['kind'], id: number, height: number, empty = false) => {
      this.targets.push({ ...p, kind, id, h: height, empty })
    }
    let p = pos(0, 0)
    add(p, () => {
      const p = pos(0, 0)
      station(a, p.x, p.y, time)
      addTarget(p, 'story', 0, 87)
    })
    p = pos(1, 0)
    add(p, () => {
      const p = pos(1, 0)
      generator(a, p.x, p.y, time, boost)
      addTarget(p, 'core', 0, 75)
    })
    const cargo = pos(3.4, 3)
    add(cargo, () => {
      depot(a, cargo.x, cargo.y)
      addTarget(cargo, 'depot', 0, 34)
    })
    const pc = pos(2.35, 3.09)
    add(pc, () => computer(a, pc.x, pc.y, time))
    const person = pos(2.79 + Math.cos(time * 0.72) * 0.27, 3.32)
    add(person, () => worker(a, person.x, person.y, time, Math.sin(time * 0.72) < 0))
    const small = pos(1.64, 1.2 + Math.sin(time * 0.6) * 0.65)
    add(small, () => worker(a, small.x, small.y, time, Math.cos(time * 0.6) > 0))
    const cycle = (g.time + sub) % PERIOD
    const distance =
      g.time < PERIOD || cycle < 0.65
        ? 0
        : cycle < 2.3
          ? Math.pow((cycle - 0.65) / 1.65, 2) * 4.2
          : cycle < 4.6
            ? -4.3 * Math.pow(1 - (cycle - 2.3) / 2.3, 2)
            : 0
    const ride = pos(4.4, 1.82 + distance)
    this.truckPos = pos(4.4, 1.82, 65)
    add(ride, () => {
      const c = a.c
      c.save()
      c.globalAlpha = Math.max(0, Math.min(1, (2.45 - Math.abs(distance)) * 1.2))
      truck(a, ride.x, ride.y, view === 1 || view === 2 ? -1 : 1, time, cargoSpecies(g))
      if (distance === 0) addTarget(ride, 'depot', 1, 45)
      c.restore()
    })
    if (cycle > 6.2 && g.waiting.some(Boolean)) {
      const u = (cycle - 6.2) / 1.8
      const box = pos(3.35 + u, 3 - u * 1.1, 34 + Math.sin(u * Math.PI) * 30)
      add(box, () => crate(a, box.x, box.y), 95)
    }
    const delivery = allocate(g)
    const tanks = new Map(g.tanks.map((t, i) => [t.id, { t, i }]))
    const racks = new Map(g.racks.map((r) => [r.id, r]))
    const slots = (kind: Kind, id: number) => {
      const v = point(kind, id),
        p = pos(v.x, v.z, v.h)
      if (!visible(p)) return
      const { x, y } = p
      const r = kind === 'rack' ? racks.get(id) : null
      const life = kind === 'tank' ? tanks.get(id) : null
      const empty = !(r || life)
      const selected = this.hover?.kind === kind && this.hover.id === id
      const active = this.mode === kind && empty
      const col = kind === 'rack' ? '#b399ff' : '#52f2ff'
      if (v.h > 0) {
        a.box(x, y + 9, 27, 27, 9, dark)
        baseTile(a, x, y, 1)
        a.path([x - DX, y + 2, x, y + DY + 2, x + DX, y + 2], '#7377b1')
      }
      if (selected || active) {
        a.diamond(x, y, 53, col)
        a.diamond(x, y, 49, empty ? '#3b4f6e' : '#282d4e')
        a.glow(x, y, 48, col, 0.33, 0.48)
      }
      if (!empty) {
        a.diamond(x, y, 46, '#141634')
        a.glow(x, y, 54, col, 0.25, 0.46)
      }
      const draw = () => {
        addTarget(p, kind, id, empty ? 6 : 66, empty)
        if (empty) {
          if (this.mode && !active) return
          const u = active ? round(Math.sin(time * 4) * 2) : 0
          const h = y - 1 + u
          const color = selected || active ? '#ffffff' : col
          a.c.globalAlpha = active || selected ? 1 : 0.7
          const d = 36
          for (const i of [-1, 1])
            for (const j of [-1, 1]) {
              a.line(x + d * i, y, x + (d - 10) * i, y + 4 * j, color)
              a.line(x, y + 16 * j, x + 10 * i, y + 12 * j, color)
            }
          a.rect(x - 7, h - 2, 15, 5, ink)
          a.rect(x - 2, h - 7, 5, 15, ink)
          a.rect(x - 6, h - 1, 13, 3, color)
          a.rect(x - 1, h - 6, 3, 13, color)
          a.c.globalAlpha = 1
          return
        }
        if (r) rack(a, x, y, r, time, boost)
        if (life) {
          tank(a, x, y, life.t, time, delivery[life.i], g.priority === id, boost)
          if (life.t.water < 55) a.oval(x, y - 26, 22, 16, '#9cc13e32')
          if (life.t.food < 20 || life.t.water < 45) {
            a.oval(x + 21, y - 71, 6, 6, ink)
            a.rect(x + 20, y - 75, 3, 5, '#ffd875')
            a.rect(x + 20, y - 69, 3, 2, '#ffd875')
          }
        }
        if (selected) {
          a.path([x - 4, y - 95, x, y - 91, x + 4, y - 95], '#ffdc75', 2)
        }
        for (const e of this.events)
          if (e.kind === kind && e.id === id) {
            const dt = time - e.start
            if (e.auto) {
              const lift = round(15 * (dt - 1) ** 2 + Math.sin(dt * 5) * 2)
              const cx = x + round(Math.sin(dt * 3 + id) * 10)
              const cy = y - 98 - lift
              a.c.globalAlpha = Math.max(0, Math.min(1, dt * 5, (2 - dt) * 3))
              a.glow(cx, cy + 15, 21, e.type === 'feed' ? '#ffc44a' : '#7becff', 0.6)
              a.image(robotSprite(), cx - 12, cy)
              a.rect(cx - 3, cy + 23, 6, 2, Math.sin(dt * 21) > 0 ? '#dbfffa' : '#67f1ff')
            }
            for (let i = 0; i < 16; i++) {
              const u = Math.cos(i * 224 + dt) * 20
              const f = (i * 0.17 + dt) % 1
              a.c.globalAlpha = 1 - dt * 0.5
              if (e.type === 'feed') a.rect(x + u, y - 74 + f * 60, 3, 2, i % 2 ? '#e2782d' : '#ffcd55')
              else if (e.type === 'clean') a.oval(x + u, y - 15 - f * 55, 2, 2, '#9afcff')
              else a.star(x + u * 2, y - f * 85, 2, i % 2 ? '#ffde72' : col)
            }
            a.c.globalAlpha = 1
          }
      }
      add(p, draw, empty ? 0 : 1)
    }
    for (let i = 0; i < 6; i++) slots('rack', i)
    for (let i = 0; i < 6; i++) slots('tank', i)
    for (const { x, z } of pads) if (z < 0 && x !== 4.4) slots('tank', 6 + (-z - 1) * 2 + (x === 3.4 ? 1 : 0))
    // 支柱も下のフロアの一部として水槽・ラックと同じ奥行き順に描く。
    const finishLevel = (level: number) => {
      if (level + 1 < floor)
        for (const foot of supports(level + 1, view)) {
          const x = round(foot.x + ox),
            y = round(foot.y + oy)
          add({ x, y }, () => {
            a.box(x, y, 3, 3, STEP, light)
            a.rect(x + 1, y - STEP + 8, 1, STEP - 16, '#9cefff')
          })
        }
      for (const job of items.sort((a, b) => a.depth - b.depth)) job.render()
      items.length = 0
    }
    finishLevel(0)
    for (const { x, z, style, sides } of pads) border(x, z, style, sides, 2)
    const order = [0, 1, 2, 3, 4, 5].sort((i, j) => {
      const u = point('rack', i),
        v = point('rack', j)
      return pos(u.x, u.z).y - pos(v.x, v.z).y
    })
    for (
      let level = Math.max(1, Math.floor((oy - h - 200) / STEP));
      level < Math.min(floor, Math.ceil((oy + 280) / STEP));
      level++
    ) {
      for (const n of order) slots('rack', level * 6 + n)
      finishLevel(level)
    }
    const age = time - this.festivalAt
    if (age >= 0 && age < 3.5) {
      const palette = this.rainbow
        ? ['#ff8264', '#79ffec', '#e284ff', '#ffda4c', '#e9ffff']
        : ['#ffb335', '#fff7a1', '#ffffee']
      for (let j = 0; j < 6; j++) {
        const f = (age - 0.32 * j) / 1.4
        if (f < 0 || f > 1) continue
        const cx = w * (0.13 + ((j * 0.47 + 0.12) % 0.74)),
          cy = h * (0.18 + ((j * 0.33) % 0.41))
        for (let k = 0; k < 26; k++) {
          const angle = k * 2.4
          const radius = Math.sqrt(f) * (k % 2 ? 62 : 42)
          const px = cx + Math.sin(angle) * radius,
            py = cy + Math.cos(angle) * radius + 25 * f * f
          const tone = palette[(k + j) % palette.length]
          a.c.globalAlpha = 1 - f
          a.star(px, py, k % 3 ? 1 : 2, tone)
          if (k % 5 === 0) a.glow(px, py, 10, tone, 0.5)
        }
      }
      a.c.globalAlpha = 1
    }
    if (this.mode) {
      const available = this.targets.filter((s) => s.empty && s.kind === this.mode)
      const d = (s: Target) => Math.hypot(s.x - w / 2, s.y - h / 2)
      const active =
        this.pin === undefined
          ? available.sort((a, b) => d(a) - d(b))[0]
          : available.find((s) => s.id === this.pin)
      for (const spot of available) {
        const chosen = active === spot && (g.guide.show || this.pin !== undefined)
        if (chosen) {
          const dx = spot.x,
            dy = spot.y - 24 + round(2 * Math.sin(time * 4))
          a.path([dx - 7, dy - 5, dx, dy + 1, dx + 7, dy - 5], ink, 5)
          a.path([dx - 6, dy - 5, dx + 1, dy + 1, dx + 8, dy - 5], '#ffe376', 3)
        }
        a.oval(spot.x, spot.y, 12, 11, '#0d1237')
        a.oval(spot.x, spot.y, 10, 9, chosen ? '#845029' : '#284169')
        a.glow(spot.x, spot.y, 20, chosen ? '#ffb135' : '#65bcff', 0.52)
        a.rect(spot.x - 2, spot.y - 8, 5, 17, '#fffbd4')
        a.rect(spot.x - 8, spot.y - 2, 17, 5, '#fffbd4')
      }
    }
  }
}
