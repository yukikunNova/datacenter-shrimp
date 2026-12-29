import { laboratory, validLab } from './research.ts'
import { MAN } from './money.ts'
import {
  start,
  capacity,
  DEBT,
  PERIOD,
  DAY,
  elapsed,
  growth,
  dayLedger,
  contracts,
  batchCount,
  type Sale,
  type Game,
} from './game.ts'
import { species } from './species.ts'

const fastest = species.reduce((a, b) => (a.seconds <= b.seconds ? a : b)).id
const key = 'ebi-dc-v1',
  backup = key + '-backup'
type StorageAPI = Pick<Storage, 'getItem' | 'setItem'>
const count = (x: number) => Number.isSafeInteger(x) && x >= 0
const validID = (id: number) => count(id) && id < species.length
function stock(id: number, units: number) {
  if (!validID(id) || !count(units)) throw Error('水槽数が不正です')
  return units * species[id].batchSize
}
function validStock(n: number, id: number) {
  return count(n) && n % species[id].batchSize === 0
}
function validSale(r: Sale) {
  return (
    validID(r.id) &&
    validStock(r.count, r.id) &&
    r.count > 0 &&
    [r.gold, r.time, r.value, r.cost].every(count) &&
    r.gold <= r.count / species[r.id].batchSize
  )
}
function migrateBatches(g: Game) {
  if (!count(g.shipped) || g.shipped !== g.book.reduce((a, b) => a + b, 0)) return false
  g.book = g.book.map((n, id) => stock(id, n))
  g.waiting = g.waiting.map((n, id) => stock(id, n))
  g.shipped = g.book.reduce((a, b) => a + b, 0)
  if (g.order.id !== -1) g.order.count = stock(g.order.id, g.order.count)
  for (const row of g.receipts) {
    row.count = stock(row.id, row.count)
    row.cost = 0
  }
  const slip = g.guide.receipt
  if (slip) {
    if (slip.count !== slip.rows.reduce((n, r) => n + r.count, 0)) return false
    for (const row of slip.rows) {
      row.count = stock(row.id, row.count)
      row.cost = 0
    }
    slip.cost = 0
    slip.count = slip.rows.reduce((n, r) => n + r.count, 0)
  }
  g.lab = laboratory()
  g.day = dayLedger()
  g.day.carried = g.today
  g.prepaidCare = 0
  g.clearedAt = null
  g.actions = null
  g.audio = start().audio
  g.version = 3
  return true
}
export function decode(data: string | null): Game | null {
  if (!data) return null
  try {
    const g = JSON.parse(data, (k, v) => (k === '__proto__' ? undefined : v)) as Game
    if (g.version === 1) {
      // v1の金額だけを移す。水槽、図鑑、日数、返済の割合はそのまま。
      for (const field of ['money', 'debt', 'sales', 'fees', 'careCost', 'today', 'record'] as const) {
        if (!count(g[field])) return null
        g[field] *= MAN
      }
      for (const row of g.receipts) {
        if (!count(row.value)) return null
        row.value *= MAN
      }
      g.order = start().order
      g.guide = {
        ...start().guide,
        show: g.stage < 3,
        fed: g.feeder && g.careCost > 0,
        cleaned: g.filter > 1,
      }
      g.version = 2
    }
    if (g.version === 2 && !migrateBatches(g)) return null
    const d = g.day
    if (
      !Object.hasOwn(contracts, d.plan) ||
      typeof d.closed !== 'boolean' ||
      (d.closed && (!g.time || g.time % DAY !== 0))
    )
      return null
    if (
      ![
        d.carried,
        d.fees,
        d.sales,
        d.power,
        d.stock,
        d.care,
        d.deposit,
        d.contractIncome,
        d.delivered,
        d.goal,
        d.reward,
        g.prepaidCare,
      ].every(count)
    )
      return null
    if (d.plan === 'rush' ? !validID(d.target) || d.goal === 0 : d.target !== -1) return null
    if (g.clearedAt !== null && (!count(g.clearedAt) || g.clearedAt > elapsed(g.time) || g.debt !== 0))
      return null
    if (
      g.actions !== null &&
      (!Array.isArray(g.actions) ||
        !g.actions.every(
          (a) =>
            Array.isArray(a) && a.length === 2 && count(a[0]) && a[0] <= g.time && typeof a[1] === 'string',
        ))
    )
      return null
    if (
      g.version !== 3 ||
      ![
        g.time,
        g.record,
        g.today,
        g.careCost,
        g.money,
        g.debt,
        g.fees,
        g.sales,
        g.shipped,
        g.gold,
        g.seed,
        g.stage,
        g.boost,
        g.bursts,
        g.floors,
        g.farms,
      ].every(count)
    )
      return null
    if (
      ![
        g.audio.music,
        g.audio.effects,
        g.guide.show,
        g.guide.fed,
        g.guide.cleaned,
        g.guide.paid,
        g.continuous,
        g.feeder,
        g.auto,
        g.paused,
        g.sound,
        g.readStory,
      ].every((x) => typeof x === 'boolean') ||
      ![g.audio.musicVolume, g.audio.effectsVolume].every((v) => count(v) && v <= 100) ||
      ![1, 2, 5].includes(g.speed)
    )
      return null
    if (
      ![1, 2, 3].includes(g.filter) ||
      !g.floors ||
      !g.farms ||
      !count(capacity(g, 'rack')) ||
      !count(capacity(g, 'tank')) ||
      g.debt > DEBT ||
      !Number.isFinite(g.charge) ||
      g.charge < 0 ||
      g.charge > 100
    )
      return null
    if (
      ![g.book, g.waiting].every(
        (a) => Array.isArray(a) && a.length === species.length && a.every(validStock),
      )
    )
      return null
    if (
      (g.order.id !== -1 && !validID(g.order.id)) ||
      !count(g.order.count) ||
      !count(g.order.completed) ||
      (g.order.id === -1
        ? g.order.count !== 0
        : !validStock(g.order.count, g.order.id) || g.order.count > g.book[g.order.id])
    )
      return null
    const receipt = g.guide.receipt
    if (
      receipt !== null &&
      (!validID(receipt.id) ||
        ![receipt.count, receipt.time, receipt.value, receipt.gold].every(count) ||
        !receipt.count ||
        receipt.count > g.shipped ||
        receipt.time > g.time ||
        receipt.gold > receipt.count ||
        receipt.value > g.sales)
    )
      return null
    if (receipt) {
      if (!count(receipt.cost) || receipt.cost > receipt.value) return null
      if (!Array.isArray(receipt.rows) || !receipt.rows.every((r) => validSale(r) && r.time === receipt.time))
        return null
      for (const key of ['value', 'count', 'gold', 'cost'] as const)
        if (receipt.rows.reduce((n, r) => n + r[key], 0) !== receipt[key]) return null
    }
    if (g.guide.paid && (!receipt || g.guide.show)) return null
    if (g.book.reduce((a, b) => a + b, 0) !== g.shipped) return null
    if (!Array.isArray(g.receipts) || !g.receipts.every(validSale)) return null
    for (const kind of ['tank', 'rack'] as const) {
      const units = kind === 'tank' ? g.tanks : g.racks
      if (!Array.isArray(units) || !units.length || units.length !== new Set(units.map((u) => u.id)).size)
        return null
      if (
        !units.every(
          (u) => count(u.id) && u.id < capacity(g, kind) && count(u.level) && u.level >= 1 && u.level <= 5,
        )
      )
        return null
    }
    // 1便までの最大数。生育研究Lv.6、強化済みメダカ、ブースト同時使用時は1ステップに1基分を超える。
    if (!validLab(g)) return null
    const peak = growth({ id: 0, species: fastest, progress: 0, level: 5, food: 100, water: 100 }, 1, g) * 3
    const maxLots = Math.ceil(peak * (PERIOD - 1))
    if (batchCount(g.waiting) > g.tanks.length * maxLots) return null
    if (g.priority !== -1 && !g.tanks.some((t) => t.id === g.priority)) return null
    if (
      !g.tanks.every(
        (t) =>
          validID(t.species) &&
          [t.food, t.water].every((v) => Number.isFinite(v) && v >= 0 && v <= 100) &&
          Number.isFinite(t.progress) &&
          t.progress >= 0 &&
          t.progress < 1,
      )
    )
      return null
    return g
  } catch {
    return null
  }
}
export function save(storage: StorageAPI, g: Game) {
  try {
    const prior = storage.getItem(key)
    if (prior && decode(prior)) storage.setItem(backup, prior)
    storage.setItem(key, JSON.stringify(g))
    return true
  } catch {
    return false
  }
}
export function load(storage: StorageAPI) {
  try {
    const data = storage.getItem(key)
    const game = decode(data)
    if (game) return { game, warning: '', source: data }
    const older = decode(storage.getItem(backup))
    if (older) return { game: older, source: data, warning: '前回の保存から復元しました' }
    return { game: start(), source: data, warning: data ? '保存を読めないため最初から開始します' : '' }
  } catch {
    return { game: start(), source: null, warning: 'このブラウザでは保存できません' }
  }
}

// 起動時・直近の保存時に見た内容と照合し、古いタブからの上書きを防ぐ。
export function session(storage: StorageAPI) {
  const initial = load(storage)
  let seen = initial.source
  function stale() {
    try {
      return storage.getItem(key) !== seen
    } catch {
      return false
    }
  }
  return {
    ...initial,
    stale,
    write() {
      if (stale()) return 'conflict'
      const next = JSON.stringify(initial.game)
      if (next !== seen && !save(storage, initial.game)) return 'unavailable'
      seen = next
      return 'saved'
    },
  }
}
