import { laboratory, prices, feedAt, cleanAt, speedBonus } from './research.ts'
import { MAN, OKU } from './money.ts'
import { species } from './species.ts'

export type Kind = 'rack' | 'tank'
export type Extension = 'floor' | 'farm'
export type Rack = { id: number; level: number }
export type Tank = Rack & { species: number; progress: number; food: number; water: number }
export type Sale = { cost: number; id: number; count: number; gold: number; value: number; time: number }
export const DEBT = 300 * OKU
export const PERIOD = 8
export const DAY = 60
// 開業日は1秒、翌日から3秒ごとに収支・生育を更新。タイムは標準速度換算。
export const cadence = (g: Game) => (g.time < DAY ? 1 : 3)
export const elapsed = (ticks: number) => (ticks <= DAY ? ticks : DAY + (ticks - DAY) * 3)
export const toTicks = (seconds: number) => (seconds <= DAY ? seconds : DAY + (seconds - DAY) / 3)
export const durationFor = (g: Game, ticks: number) => elapsed(g.time + ticks) - elapsed(g.time)
export const secondsLeft = (g: Game, sub = 0) =>
  g.day.closed ? 0 : Math.ceil((DAY - (g.time % DAY) - sub) * cadence(g))
export const contracts = {
  opening: { name: '開業プラン', rate: 12, heat: 10, stock: 75 },
  cloud: { name: 'クラウド優先', rate: 18, heat: 6, stock: 75 },
  farm: { name: '養殖優先', rate: 11, heat: 15, stock: 50 },
  rush: { name: '特急便', rate: 12, heat: 10, stock: 75 },
} as const
export type Plan = keyof typeof contracts
export function dayLedger(plan: Plan = 'opening') {
  return {
    plan,
    carried: 0,
    closed: false,
    fees: 0,
    sales: 0,
    power: 0,
    stock: 0,
    care: 0,
    deposit: 0,
    contractIncome: 0,
    target: -1,
    delivered: 0,
    goal: 0,
    reward: 0,
  }
}
export function netProfit(day: ReturnType<typeof dayLedger>) {
  return (
    day.carried + day.fees + day.sales + day.contractIncome - day.deposit - day.power - day.stock - day.care
  )
}
export function start() {
  return {
    version: 3,
    lab: laboratory(),
    time: 0,
    money: 12000 * MAN,
    debt: DEBT,
    day: dayLedger(),
    prepaidCare: 0,
    clearedAt: null as number | null,
    actions: [] as [number, string][] | null,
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
    audio: { music: true, effects: true, musicVolume: 35, effectsVolume: 65 },
    readStory: false,
    order: { id: -1, count: 0, completed: 0 },
    guide: {
      show: true,
      fed: false,
      cleaned: false,
      paid: false,
      receipt: null as (Sale & { rows: Sale[] }) | null,
    },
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
      return (3000 + Math.max(0, g.racks.length - 5) * 350) * MAN
    case 'tank':
      return (2500 + Math.max(0, g.tanks.length - 3) * 500) * MAN
    case 'floor':
      return 12000 * MAN * g.floors
    case 'farm':
      return OKU * g.farms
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
    g.tanks.push({ id, level: 1, species: breed, progress: 0, food: 55, water: 100 })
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
  return 4000 * MAN * level ** 2
}
export function upgrade(g: Game, kind: Kind, id: number) {
  const target = (kind === 'rack' ? g.racks : g.tanks).find((i) => i.id === id)
  if (!target || target.level >= 5 || g.money < upgradeCost(target.level)) return false
  g.money -= upgradeCost(target.level)
  target.level++
  return true
}
// 図鑑の一括操作でも、検算に残すのは個々の水槽の切り替え。
export function switchTargets(g: Game, id: number) {
  if (!g.lab.feed || !g.lab.clean || !species[id] || id >= unlocked(g)) return []
  return g.tanks
    .filter(
      (t) => t.species !== id && t.species !== g.order.id && (g.day.closed || t.species !== g.day.target),
    )
    .sort((a, b) => a.progress - b.progress || a.id - b.id)
    .slice(0, 3)
}
export function switchSpecies(g: Game, id: number, breed: number) {
  const t = g.tanks.find((i) => i.id === id)
  if (!t || !species[breed] || breed >= unlocked(g) || breed === t.species) return false
  t.species = breed
  t.progress = 0
  return true
}
export function payments(g: Game) {
  const full = Math.min(g.debt, g.money)
  return { full, options: [OKU, 10 * OKU].filter((n) => n < g.debt && n !== full) }
}
export function harvestIncome(g: Game, before: { sales: number; cost: number }) {
  return g.sales - before.sales - (g.day.stock - before.cost)
}
export function repay(g: Game, amount: number) {
  const pay = Math.min(amount, g.debt)
  if (!Number.isInteger(pay) || pay <= 0 || pay > g.money) return false
  g.money -= pay
  g.debt -= pay
  if (g.debt === 0 && g.clearedAt === null) g.clearedAt = elapsed(g.time)
  return true
}
// book、waiting、注文明細は匹数。図鑑の解放とミッションは収穫した水槽の数で進む。
export function population(g: Game) {
  return g.tanks.reduce((n, t) => n + species[t.species].batchSize, 0)
}
export function batchCount(quantities: number[]) {
  return quantities.reduce((n, q, id) => n + q / species[id].batchSize, 0)
}
export function harvests(g: Game) {
  return batchCount(g.book)
}
export function unlocked(g: Game) {
  return Math.min(100, 5 + 5 * Math.floor(Math.sqrt(harvests(g) / 4)))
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
export function income(g: Game, r: Rack, plan: Plan = g.day.plan) {
  return r.level * (contracts[plan].rate + bonus(g) * 2) * MAN
}
export function summary(g: Game, plan: Plan = g.day.plan) {
  const levels = g.racks.reduce((n, r) => n + r.level, 0)
  const heat = levels * contracts[plan].heat
  const rate = levels * income(g, { id: 0, level: 1 }, plan)
  const power = levels * 10 * MAN
  const net = rate * (g.boost ? 2 : 1) - power
  const used = g.tanks.reduce((n, t) => n + demand(t), 0)
  return { heat, used, rate, free: heat - used, power, net, levels }
}
export function dayRevenue(g: Game) {
  return g.day.closed ? g.day.carried + g.day.fees + g.day.sales : g.today
}
export function dayNumber(g: Game) {
  return Math.floor(g.time / DAY) + (g.day.closed ? 0 : 1)
}
export function rushOffer(g: Game) {
  const day = Math.floor(g.time / DAY)
  const tier = Math.floor(day / 5) % Math.max(1, Math.floor(unlocked(g) / 5))
  const id = (day % 5) + tier * 5
  const s = species[id],
    deposit = s.unitPrice * s.batchSize
  return { id, deposit, reward: deposit * 4, goal: s.batchSize * 3 }
}
export function beginDay(g: Game, plan: Plan) {
  if (!g.day.closed || !['cloud', 'farm', 'rush'].includes(plan)) return false
  const day = dayLedger(plan)
  if (plan === 'rush') {
    const { id, deposit, reward, goal } = rushOffer(g)
    if (g.money < deposit) return false
    g.money -= deposit
    Object.assign(day, { target: id, deposit, reward, goal })
  }
  day.care = g.prepaidCare
  g.prepaidCare = 0
  g.day = day
  return true
}
export function stockCost(g: Game, id: number) {
  const s = species[id]
  return (s.unitPrice * s.batchSize * contracts[g.day.plan].stock) / 100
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
  return { units, cost: units.length * prices(g)[action] }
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
  if (g.day.closed) g.prepaidCare += cost
  else g.day.care += cost
  if (action === 'feed') g.guide.fed = true
  else g.guide.cleaned = true
  for (const t of units) {
    if (action === 'feed') feed(t)
    else t.water = 100
  }
  return true
}
export function improveFilter(g: Game) {
  if (g.filter >= 3 || g.money < g.filter * 8000 * MAN) return false
  g.money -= g.filter * 8000 * MAN
  g.filter++
  return true
}
export function condition(t: Tank) {
  return (0.64 + 0.006 * t.food) * (0.56 + 0.0044 * t.water)
}
export function growth(t: Tank, supply: number, g?: Game) {
  if (t.food <= 0 || t.water < 30) return 0
  return (
    (speedBonus(g?.lab.growth ?? 0) * condition(t) * (0.15 + 0.85 * supply) * (1 + 0.55 * (t.level - 1))) /
    species[t.species].seconds
  )
}
export function burst(g: Game) {
  if (g.charge < 100 || g.boost > 0) return false
  g.charge = 0
  g.boost = 15
  g.bursts++
  return true
}
export function market(g: Game) {
  return (dayNumber(g) - 1) % 5
}
export function unitPrice(g: Game, id: number) {
  return species[id].unitPrice * (market(g) === id % 5 ? 2 : 1)
}
// 金色は水槽単位で当選。混載時も単価と匹数を区別する。過去の伝票は当時の売上を優先する。
export function saleLines(r: Sale) {
  const golden = r.gold * species[r.id].batchSize
  const price = r.value / (r.count + golden * 4)
  return [
    { gold: false, count: r.count - golden, price },
    { gold: true, count: golden, price: price * 5 },
  ].filter((line) => line.count > 0)
}
function receive(g: Game, n: number, cost: number) {
  g.money += n - cost
  g.today += n
  if (g.auto) repay(g, Math.floor((n - cost) * 0.3))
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
    const { batchSize, unitPrice } = species[id]
    const lots = count / batchSize
    let gold = 0
    for (let i = 0; i < lots; i++) {
      g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
      if (g.seed % 20 === 0 && (g.day.care > 0 || g.boost > 0)) gold++
    }
    const value =
      unitPrice * (count + gold * batchSize * 4) * (Math.floor((g.time - 1) / 60) % 5 === id % 5 ? 2 : 1)
    if (g.order.id === id) g.order.count += count
    g.shipped += count
    g.sales += value
    g.book[id] += count
    g.gold += gold
    g.waiting[id] = 0
    const cost = stockCost(g, id) * lots
    g.day.stock += cost
    g.day.sales += value
    if (g.day.target === id) g.day.delivered += count
    receipts.push({ id, count, gold, value, cost, time: g.time })
    receive(g, value, cost)
  })
  if (receipts.length && nextStep(g) === 'ship') {
    const primary = receipts.reduce((p, r) => (p.value > r.value ? p : r))
    g.guide.receipt = {
      ...primary,
      rows: [...receipts],
      cost: receipts.reduce((n, r) => n + r.cost, 0),
      count: receipts.reduce((n, r) => n + r.count, 0),
      value: receipts.reduce((n, r) => n + r.value, 0),
      gold: receipts.reduce((n, r) => n + r.gold, 0),
    }
  }
  if (receipts.length)
    g.receipts = [...receipts.sort((a, b) => b.gold - a.gold || b.value - a.value), ...g.receipts].slice(
      0,
      24,
    )
}
// 営業1日を60回に分けて更新。描画・倍速・保存タイミングに左右されない。
export function tick(g: Game, steps = 1, onCare?: (id: number, kind: Care) => void) {
  if (g.day.closed || !Number.isSafeInteger(steps) || steps <= 0) return
  steps = Math.min(steps, DAY - (g.time % DAY))
  const totals = summary(g),
    delivery = allocate(g, totals),
    cost = prices(g)
  for (let i = 0; i < steps; i++) {
    if (g.lab.autoBoost && g.charge >= 100 && !g.boost) burst(g)
    g.time++
    const fee = totals.levels * income(g, { id: 0, level: 1 }) * (g.boost ? 2 : 1)
    g.day.fees += fee
    g.day.power += totals.power
    receive(g, fee, totals.power)
    g.fees += fee
    g.tanks.forEach((t, k) => {
      t.food = Math.max(0, t.food - 1)
      const waste = (t.food > 0 ? 0.5 : 0.27) + 0.08 * (t.level - 1)
      t.water = Math.max(20, Math.min(100, t.water + 0.18 + (g.filter - 1) * 0.54 - waste))
      if (g.feeder && t.food <= feedAt(g) && g.money >= cost.feed) {
        g.money -= cost.feed
        g.careCost += cost.feed
        g.day.care += cost.feed
        g.lab.fed++
        onCare?.(t.id, 'feed')
        g.guide.fed = true
        feed(t)
      }
      if (g.lab.autoClean && t.water <= cleanAt(g) && g.money >= cost.clean) {
        g.money -= cost.clean
        g.careCost += cost.clean
        g.day.care += cost.clean
        g.lab.cleaned++
        onCare?.(t.id, 'clean')
        g.guide.cleaned = true
        t.water = 100
      }
      t.progress += growth(t, delivery[k], g) * (g.boost ? 3 : 1)
      if (t.progress >= 1) {
        const count = Math.floor(t.progress)
        g.waiting[t.species] += count * species[t.species].batchSize
        t.progress -= count
      }
    })
    if (g.time % PERIOD === 0) ship(g)
    if (g.time % DAY === 0) {
      g.day.closed = true
      if (g.day.target >= 0 && g.day.delivered >= g.day.goal) {
        g.day.contractIncome = g.day.reward
        g.money += g.day.contractIncome
      }
      g.record = Math.max(g.record, g.today)
      g.today = 0
    }
    if (g.boost) g.boost--
    else
      g.charge = Math.min(
        100,
        g.charge + 1 + Math.max(0, g.lab.boost - 1) * 0.5 + Math.min(4, Math.max(0, totals.free) / 10),
      )
  }
}
export function quest(g: Game, stage = g.stage) {
  const distinct = g.book.filter(Boolean).length
  const tasks: [string, number, number, number][] = [
    ['サーバーを1台増やそう', g.racks.length - 5, 1, 1500],
    ['水槽を1基増やそう', g.tanks.length - 3, 1, 2000],
    ['餌やりかろ過をしよう', g.careCost > 0 ? 1 : 0, 1, 1500],
    ['水槽8基分を出荷しよう', harvests(g), 8, 2500],
    ['熱ブーストを使おう', g.bursts, 1, 3000],
    ['空想の生き物を出荷しよう', g.book.some((n, id) => n > 0 && species[id].dream) ? 1 : 0, 1, 4000],
    ['サーバー棟を2階にしよう', g.floors, 2, 5500],
    ['養殖場を拡張しよう', g.farms, 2, 6000],
    ['借金を10億円返そう', DEBT - g.debt, 10 * OKU, 10000],
    ['図鑑に10種登録しよう', distinct, 10, 20000],
    ['金色の群れを出荷しよう', g.gold, 3, 30000],
    ['サーバーを20台にしよう', g.racks.length, 20, 40000],
    ['借金を完済しよう', DEBT - g.debt, DEBT, 100000],
    ['生き物図鑑を完成させよう', distinct, 100, 1000000],
  ]
  const round = stage - tasks.length + 1
  const [name, current, goal, reward] = tasks[stage] ?? [
    '宇宙一の養殖場へ',
    harvests(g),
    2000 * round,
    100000 * round,
  ]
  return { name, current: Math.min(goal, current), goal, reward: reward * MAN, ready: current >= goal }
}
export function claim(g: Game) {
  const q = quest(g)
  if (!q.ready) return false
  g.money += q.reward
  g.stage++
  return true
}

// 建設やお世話の順は自由。スキップ中の成果も、実際に行った操作から判断する。
export function nextStep(g: Game) {
  if (g.guide.paid) return 'complete'
  if (g.racks.length < 6) return 'rack'
  if (g.tanks.length < 4) return 'tank'
  if (!g.guide.fed) return 'feed'
  if (!g.guide.cleaned && g.filter < 2) return 'clean'
  return g.guide.receipt ? 'invoice' : 'ship'
}

export function settleOpening(g: Game, pay: boolean) {
  if (nextStep(g) !== 'invoice' || (pay && g.debt === 0)) return false
  g.guide.paid = true
  g.guide.show = false
  g.money += OKU
  if (pay) repay(g, OKU)
  return true
}

export function readyQuests(g: Game) {
  const list: ReturnType<typeof quest>[] = []
  // 通常ミッションをまとめて受領。繰り返し目標は一回分ずつ。
  for (let i = g.stage; ; i++) {
    const q = quest(g, i)
    if (!q.ready) break
    list.push(q)
    if (i >= 13) break
  }
  return list
}

export function claimReady(g: Game) {
  const list = readyQuests(g)
  g.money += list.reduce((n, item) => n + item.reward, 0)
  g.stage += list.length
  return list
}
