import { study } from './research.ts'
import {
  start,
  elapsed,
  toTicks,
  tick,
  type Game,
  type Kind,
  type Plan,
  buy,
  expand,
  upgrade,
  care,
  improveFilter,
  switchSpecies,
  claimReady,
  settleOpening,
  beginDay,
  burst,
  repay,
  payments,
} from './game.ts'
import { accept, cancelOrder, collectOrder } from './orders.ts'
export type Proof = { rules: 1; seconds: number; actions: [number, string][] }
export type Score = { seconds: number; shipped: number; racks: number; tanks: number }
export type Entry = Score & { id: string; name: string }
export const MAX_ACTIONS = 4096
export const MAX_SECONDS = 86400

function apply(g: Game, key: string) {
  const [op, a, b] = key.split(':')
  const n = Number(a),
    i = Number(b)
  const kind = a as Kind
  switch (op) {
    case 'buy':
      return (kind === 'rack' || kind === 'tank') && buy(g, kind, i)
    case 'extend':
      return (a === 'floor' || a === 'farm') && expand(g, a)
    case 'upgrade':
      return (kind === 'rack' || kind === 'tank') && upgrade(g, kind, i)
    case 'feed':
    case 'clean':
      return care(g, op, a === undefined ? undefined : n)
    case 'study':
      return study(g, a)
    case 'robot':
      if (a === 'clean' && g.lab.clean) {
        g.lab.autoClean = !g.lab.autoClean
        return true
      }
      if (a === 'boost' && g.lab.boost) {
        g.lab.autoBoost = !g.lab.autoBoost
        return true
      }
      return false
    case 'feeder':
      g.feeder = !g.feeder
      return true
    case 'improve':
      return improveFilter(g)
    case 'priority':
      if (n !== -1 && !g.tanks.some((t) => t.id === n)) return false
      g.priority = n
      return true
    case 'boost':
      return burst(g)
    case 'change':
      return switchSpecies(g, i, n)
    case 'auto':
      g.auto = !g.auto
      return true
    case 'pay': {
      const { options, full } = payments(g)
      return (n === full || options.includes(n)) && repay(g, n)
    }
    case 'plan':
      return beginDay(g, a as Plan)
    case 'mission':
      return !!claimReady(g).length
    case 'settle':
      if (!settleOpening(g, a === 'pay')) return false
      claimReady(g)
      return true
    case 'accept':
      return accept(g, n)
    case 'collectOrder':
      return !!collectOrder(g)
    case 'cancelOrder':
      return cancelOrder(g)
    default:
      return false
  }
}
const commandPattern =
  /^(?:(?:buy|upgrade):(?:tank|rack):\d+|extend:(?:floor|farm)|(?:feed|clean)(?::\d+)?|change:\d+:\d+|priority:(?:-1|\d+)|(?:accept|pay):\d+|plan:(?:cloud|farm|rush)|settle:(?:keep|pay)|study:(?:starter|feed|clean|boost|growth)|robot:(?:clean|boost)|auto|feeder|improve|boost|mission|collectOrder|cancelOrder)$/

// 盤面を変える操作のみを記録。音量や視点、選択中の画面、実時間は含めない。
export function command(g: Game, key: string) {
  const live = g.debt > 0
  if (key.length > 48 || !commandPattern.test(key) || !apply(g, key)) return false
  if (live && g.actions) {
    if (g.actions.length >= MAX_ACTIONS || elapsed(g.time) > MAX_SECONDS) g.actions = null
    else g.actions.push([g.time, key])
  }
  return true
}
export function proofOf(g: Game): Proof | null {
  if (!g.actions || !g.clearedAt || g.debt) return null
  return { rules: 1, seconds: g.clearedAt, actions: g.actions }
}

// クライアントが申告する資金・設備・獲得金額は読み込まない。初期盤面から再計算する。
export function verify(input: unknown): Score | null {
  if (!input || typeof input !== 'object') return null
  const { rules, seconds, actions } = input as Proof
  if (
    rules !== 1 ||
    !Number.isSafeInteger(seconds) ||
    seconds < 1 ||
    seconds > MAX_SECONDS ||
    !Array.isArray(actions) ||
    actions.length > MAX_ACTIONS
  )
    return null
  const target = toTicks(seconds)
  if (!Number.isInteger(target)) return null
  const g = start()
  g.actions = null
  let budget = 3_000_000
  const advance = (to: number) => {
    budget -= (to - g.time + 1) * (g.tanks.length + 2) + g.racks.length
    if (budget < 0) return false
    tick(g, to - g.time)
    return g.time === to
  }
  for (const step of actions) {
    if (!Array.isArray(step) || step.length !== 2) return null
    const [at, key] = step
    if (!Number.isSafeInteger(at) || at < g.time || at > target || typeof key !== 'string') return null
    if (!advance(at) || !g.debt || !command(g, key)) return null
  }
  if (!advance(target) || g.debt || g.clearedAt !== seconds) return null
  return { seconds, shipped: g.shipped, racks: g.racks.length, tanks: g.tanks.length }
}
export function ranked(entries: Entry[]) {
  const sorted = [...new Map(entries.map((s) => [s.id, s])).values()].sort((a, b) => a.seconds - b.seconds)
  let position = 0
  return sorted.map((e, i) => {
    if (!i || sorted[i - 1].seconds !== e.seconds) position = i + 1
    return { ...e, rank: position }
  })
}
export function duration(seconds: number) {
  return Math.floor(seconds / 60) + '分' + String(seconds % 60).padStart(2, '0') + '秒'
}
