import type { Game } from './game.ts'
import { species } from './species.ts'
import { MAN } from './money.ts'
export const levels = {
  feed: [2, 45, 180],
  clean: [2, 60, 210],
  boost: [80, 280, 750],
  growth: [28, 75, 160, 310, 530, 900],
}
export type Research = keyof typeof levels
export const names = { feed: '給餌ロボ', clean: 'ろ過ロボ', boost: '自動熱ブースト', growth: '生育研究' }
export const topics = Object.keys(levels) as Research[]
export function laboratory() {
  return { feed: 0, clean: 0, boost: 0, growth: 0, autoClean: false, autoBoost: false, fed: 0, cleaned: 0 }
}
export function levelCap(kind: Research) {
  return levels[kind].length
}
export function points(g: Game) {
  return g.book.reduce(
    (sum, count, id) => sum + (count ? 3 + count / species[id].batchSize : 0),
    g.order.completed * 8,
  )
}
export function balance(g: Game) {
  return topics.reduce((n, k) => n - levels[k].slice(0, g.lab[k]).reduce((a, b) => a + b, 0), points(g))
}
export function prices(g: Game) {
  return { feed: [120, 90, 65, 40][g.lab.feed] * MAN, clean: [180, 120, 85, 45][g.lab.clean] * MAN }
}
export function feedAt(g: Game) {
  return [35, 50, 60, 70][g.lab.feed]
}
export function cleanAt(g: Game) {
  return [0, 60, 70, 85][g.lab.clean]
}
export function speedBonus(level: number) {
  return 1.04 ** level
}
export function study(g: Game, topic: string) {
  if (topic === 'starter') {
    if (g.lab.feed || g.lab.clean || balance(g) < levels.feed[0] + levels.clean[0]) return false
    g.lab.feed = 1
    g.lab.clean = 1
    g.feeder = true
    g.lab.autoClean = true
    return true
  }
  if (!topics.includes(topic as Research)) return false
  const key = topic as Research,
    lv = g.lab[key],
    cost = levels[key][lv]
  if (cost === undefined || cost > balance(g)) return false
  g.lab[key]++
  if (!lv) {
    if (key === 'feed') g.feeder = true
    if (key === 'clean') g.lab.autoClean = true
    if (key === 'boost') g.lab.autoBoost = true
  }
  return true
}
export function canStudy(g: Game) {
  const left = balance(g)
  return topics.some((k) => left >= levels[k][g.lab[k]])
}
export function validLab(g: Game) {
  const l = g.lab
  return (
    !!l &&
    [l.fed, l.cleaned].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    [l.autoBoost, l.autoClean].every((v) => typeof v === 'boolean') &&
    (!l.autoBoost || l.boost > 0) &&
    (!l.autoClean || l.clean > 0) &&
    topics.every((k) => Number.isSafeInteger(l[k]) && l[k] >= 0 && l[k] <= levelCap(k)) &&
    balance(g) >= 0
  )
}
