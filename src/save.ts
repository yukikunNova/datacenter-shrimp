import { MAN } from './money.ts'
import { start, capacity, DEBT, PERIOD, type Game } from './game.ts'
import { species } from './species.ts'

const key = 'ebi-dc-v1',
  backup = key + '-backup'
type StorageAPI = Pick<Storage, 'getItem' | 'setItem'>
const count = (x: number) => Number.isSafeInteger(x) && x >= 0
const validID = (id: number) => count(id) && id < species.length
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
    if (
      g.version !== 2 ||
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
    if (![g.book, g.waiting].every((a) => Array.isArray(a) && a.length === species.length && a.every(count)))
      return null
    if (
      (g.order.id !== -1 && !validID(g.order.id)) ||
      !count(g.order.count) ||
      !count(g.order.completed) ||
      g.order.count > g.shipped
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
      if (
        !Array.isArray(receipt.rows) ||
        !receipt.rows.every(
          (r) => validID(r.id) && r.time === receipt.time && [r.value, r.count, r.gold].every(count),
        )
      )
        return null
      for (const key of ['value', 'count', 'gold'] as const)
        if (receipt.rows.reduce((n, r) => n + r[key], 0) !== receipt[key]) return null
    }
    if (g.guide.paid && (!receipt || g.guide.show)) return null
    if (g.book.reduce((a, b) => a + b, 0) !== g.shipped) return null
    if (
      !Array.isArray(g.receipts) ||
      !g.receipts.every((r) => validID(r.id) && [r.count, r.gold, r.value, r.time].every(count))
    )
      return null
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
    // 集荷周期中に、1基で毎秒1匹以上育つことはない。
    if (g.waiting.reduce((n, v) => n + v, 0) > g.tanks.length * PERIOD) return null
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
