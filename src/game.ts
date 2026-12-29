import { species } from './species.ts'

export type Kind = 'rack' | 'tank'
export type Extension = 'floor' | 'farm'
export type Rack = { id: number; level: number }
export type Tank = Rack & { species: number; progress: number; food: number; water: number }
export type Sale = { id: number; count: number; gold: number; value: number; time: number }
export const DEBT = 3000000
export const PERIOD = 8
export function start() {
  return {
    version: 1,
    time: 0,
    money: 12000,
    debt: DEBT,
    auto: false,
    fees: 0,
    sales: 0,
    today: 0,
    record: 0,
    shipped: 0,
    book: species.map(() => 0),
    gold: 0,
    seed: 727,
    stage: 0,
    priority: -1,
    feeder: false,
    filter: 1,
    careCost: 0,
    charge: 40,
    boost: 0,
    bursts: 0,
    floors: 1,
    farms: 1,
    receipts: [] as Sale[],
    waiting: species.map(() => 0),
    racks: [0, 1, 2, 3, 4].map((id) => ({ id, level: 1 })),
    tanks: [0, 1, 2].map((id, i) => ({
      id,
      species: i,
      food: 80,
      water: 97,
      progress: [0.65, 0.34, 0.07][i],
      level: 1,
    })),
    speed: 1,
    paused: false,
    continuous: false,
    sound: true,
    readStory: false,
  }
}
export type Game = ReturnType<typeof start>

export function capacity(g: Game, kind: Kind) {
  return kind === 'rack' ? 6 * g.floors : 6 + 4 * (g.farms - 1)
}
export function slots(g: Game, kind: Kind) {
  return Array.from({ length: capacity(g, kind) }, (_, i) => i)
}
export function price(g: Game, kind: Kind | Extension) {
  switch (kind) {
    case 'rack':
      return 3000 + Math.max(0, g.racks.length - 5) * 350
    case 'tank':
      return 2500 + Math.max(0, g.tanks.length - 3) * 500
    case 'floor':
      return 12000 * g.floors
    case 'farm':
      return 10000 * g.farms
  }
}
export function buy(g: Game, kind: Kind, id: number, breed = 0) {
  const cost = price(g, kind)
  if (!Number.isInteger(id) || id < 0 || id >= capacity(g, kind) || g.money < cost) return false
  if (kind === 'rack') {
    if (g.racks.some((r) => r.id === id)) return false
    g.racks.push({ id, level: 1 })
  } else {
    if (!species[breed] || breed >= unlocked(g) || g.tanks.some((t) => t.id === id)) return false
    g.tanks.push({ id, level: 1, species: breed, progress: 0, food: 100, water: 100 })
  }
  g.money -= cost
  return true
}
export function expand(g: Game, kind: Extension) {
  const cost = price(g, kind)
  if (g.money < cost) return false
  if (kind === 'floor') g.floors++
  else g.farms++
  g.money -= cost
  return true
}
export function upgradeCost(level: number) {
  return 4000 * level ** 2
}
export function upgrade(g: Game, kind: Kind, id: number) {
  const target = (kind === 'rack' ? g.racks : g.tanks).find((i) => i.id === id)
  if (!target || target.level >= 5 || g.money < upgradeCost(target.level)) return false
  g.money -= upgradeCost(target.level)
  target.level++
  return true
}
export function switchSpecies(g: Game, id: number, breed: number) {
  const t = g.tanks.find((i) => i.id === id)
  if (!t || !species[breed] || breed >= unlocked(g) || breed === t.species) return false
  t.species = breed
  t.progress = 0
  return true
}
export function repay(g: Game, amount: number) {
  const pay = Math.min(amount, g.debt)
  if (!Number.isInteger(pay) || pay <= 0 || pay > g.money) return false
  g.money -= pay
  g.debt -= pay
  return true
}
export function unlocked(g: Game) {
  return Math.min(100, 5 + 5 * Math.floor(Math.sqrt(g.shipped / 4)))
}
export function needFor(id: number) {
  return 4 * Math.floor(id / 5) ** 2
}
export function bonus(g: Game) {
  return Math.floor((DEBT - g.debt) / (DEBT / 5))
}
export function demand(t: Tank) {
  return species[t.species].heat + 2 * (t.level - 1)
}
export function income(g: Game, r: Rack) {
  return r.level * (12 + bonus(g) * 2)
}
export function summary(g: Game) {
  const heat = g.racks.reduce((n, r) => n + r.level * 10, 0)
  const rate = g.racks.reduce((n, r) => n + income(g, r), 0)
  const used = g.tanks.reduce((n, t) => n + demand(t), 0)
  return { heat, used, rate, free: heat - used }
}
// 優先水槽に必要な分だけ渡し、残りは他の水槽の需要に比例して分配する。
export function allocate(g: Game, totals = summary(g)) {
  const target = g.tanks.find((t) => t.id === g.priority)
  const reserve = target ? demand(target) : 0
  const rest = Math.min(1, Math.max(0, totals.heat - reserve) / Math.max(1, totals.used - reserve))
  return g.tanks.map((t) => (t === target ? Math.min(1, totals.heat / reserve) : rest))
}
export type Care = 'feed' | 'clean'
function needed(t: Tank, action: Care) {
  return action === 'feed' ? t.food <= 85 : t.water < 99
}
export function careQuote(g: Game, action: Care, id?: number) {
  const units = g.tanks.filter((t) => (id === undefined || t.id === id) && needed(t, action))
  return { units, cost: units.length * (action === 'feed' ? 120 : 180) }
}
function feed(t: Tank) {
  t.water = Math.max(20, t.water - 3 - t.food * 0.09)
  t.food = 100
}
export function care(g: Game, action: Care, id?: number) {
  const { units, cost } = careQuote(g, action, id)
  if (!units.length || cost > g.money) return false
  g.money -= cost
  g.careCost += cost
  for (const t of units) {
    if (action === 'feed') feed(t)
    else t.water = 100
  }
  return true
}
export function improveFilter(g: Game) {
  if (g.filter >= 3 || g.money < g.filter * 8000) return false
  g.money -= g.filter * 8000
  g.filter++
  return true
}
export function condition(t: Tank) {
  return (0.64 + 0.006 * t.food) * (0.56 + 0.0044 * t.water)
}
export function growth(t: Tank, supply: number) {
  return (condition(t) * (0.15 + 0.85 * supply) * (1 + 0.55 * (t.level - 1))) / species[t.species].seconds
}
export function burst(g: Game) {
  if (g.charge < 100 || g.boost > 0) return false
  g.charge = 0
  g.boost = 15
  g.bursts++
  return true
}
export function market(g: Game) {
  return Math.floor(g.time / 60) % 5
}
function receive(g: Game, n: number) {
  g.money += n
  g.today += n
  if (g.auto) repay(g, Math.floor(n * 0.3))
}
// 出発中は実際の伝票を、到着後は集荷待ちの中で最多の種を車体に表示する。
export function cargo(g: Game) {
  const latest = g.receipts[0]
  if (latest && g.time - latest.time < 3) return latest.id
  const max = Math.max(...g.waiting)
  return max ? g.waiting.indexOf(max) : g.tanks[0].species
}
function ship(g: Game) {
  const receipts: Sale[] = []
  g.waiting.forEach((count, id) => {
    if (!count) return
    let gold = 0
    for (let i = 0; i < count; i++) {
      g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
      if (g.seed % 20 === 0) gold++
    }
    const value =
      species[id].price * (count + gold * 4) * (Math.floor((g.time - 1) / 60) % 5 === id % 5 ? 2 : 1)
    g.shipped += count
    g.sales += value
    g.book[id] += count
    g.gold += gold
    g.waiting[id] = 0
    receipts.push({ id, count, gold, value, time: g.time })
    receive(g, value)
  })
  if (receipts.length)
    g.receipts = [...receipts.sort((a, b) => b.gold - a.gold || b.value - a.value), ...g.receipts].slice(
      0,
      24,
    )
}
// 一秒単位。描画のフレームレート・倍速・保存のタイミングに依存させない。
export function tick(g: Game, seconds = 1) {
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return
  const totals = summary(g),
    delivery = allocate(g, totals)
  for (let i = 0; i < seconds; i++) {
    g.time++
    const fee = (totals.heat / 10) * (12 + bonus(g) * 2) * (g.boost ? 2 : 1)
    receive(g, fee)
    g.fees += fee
    g.tanks.forEach((t, k) => {
      t.food = Math.max(0, t.food - 1)
      const waste = (t.food > 0 ? 0.5 : 0.27) + 0.08 * (t.level - 1)
      t.water = Math.max(20, Math.min(100, t.water + 0.18 + (g.filter - 1) * 0.54 - waste))
      if (g.feeder && t.food <= 35 && g.money >= 120) {
        g.money -= 120
        g.careCost += 120
        feed(t)
      }
      t.progress += growth(t, delivery[k]) * (g.boost ? 3 : 1)
      if (t.progress >= 1) {
        const count = Math.floor(t.progress)
        g.waiting[t.species] += count
        t.progress -= count
      }
    })
    if (g.time % PERIOD === 0) ship(g)
    if (g.time % 60 === 0) {
      g.record = Math.max(g.record, g.today)
      g.today = 0
    }
    if (g.boost) g.boost--
    else g.charge = Math.min(100, g.charge + 1 + Math.min(4, Math.max(0, totals.free) / 10))
  }
}
export function quest(g: Game) {
  const distinct = g.book.filter(Boolean).length
  const tasks: [string, number, number, number][] = [
    ['サーバーを1台増やそう', g.racks.length - 5, 1, 1500],
    ['水槽を1基増やそう', g.tanks.length - 3, 1, 2000],
    ['餌やりかろ過をしよう', g.careCost > 0 ? 1 : 0, 1, 1500],
    ['生き物を出荷しよう', g.shipped, 8, 2500],
    ['熱ブーストを使おう', g.bursts, 1, 3000],
    ['空想の生き物を出荷しよう', g.book.some((n, id) => n > 0 && species[id].dream) ? 1 : 0, 1, 4000],
    ['サーバー棟を2階にしよう', g.floors, 2, 5500],
    ['養殖場を拡張しよう', g.farms, 2, 6000],
    ['借金を10万円返そう', DEBT - g.debt, 100000, 10000],
    ['図鑑に10種登録しよう', distinct, 10, 20000],
    ['金色の生き物を出荷しよう', g.gold, 3, 30000],
    ['サーバーを20台にしよう', g.racks.length, 20, 40000],
    ['借金を完済しよう', DEBT - g.debt, DEBT, 100000],
    ['生き物図鑑を完成させよう', distinct, 100, 1000000],
  ]
  const round = g.stage - tasks.length + 1
  const [name, current, goal, reward] = tasks[g.stage] ?? [
    '宇宙一の養殖場へ',
    g.shipped,
    2000 * round,
    100000 * round,
  ]
  return { name, current: Math.min(goal, current), goal, reward, ready: current >= goal }
}
export function claim(g: Game) {
  const q = quest(g)
  if (!q.ready) return false
  g.money += q.reward
  g.stage++
  return true
}
