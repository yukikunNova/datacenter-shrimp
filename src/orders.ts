import { type Game, unlocked, harvests } from './game.ts'
import { species } from './species.ts'
import { MAN } from './money.ts'

export const buyers = ['月面ホテル', '火星水族館', '土星研究所', '銀河百貨店', '星雲カフェ', '宇宙港の市場']
export const customer = (id: number) => buyers[id % buyers.length]
export const orderGoal = (id: number) => species[id].batchSize * (species[id].dream ? 2 : 3)
export const orderReward = (id: number) => species[id].unitPrice * orderGoal(id) * 2 + 1000 * MAN
export const delivered = (g: Game) => g.order.id >= 0 && g.order.count >= orderGoal(g.order.id)

// いま育てている種のほかに、未出荷のものや新しく解放されたものを優先。
export function offers(g: Game) {
  if (harvests(g) < 4 && !g.guide.paid) return []
  const count = unlocked(g),
    round = g.order.completed
  const growing = Array.from(new Set(g.tanks.map((t) => t.species)))
  const ids = Array.from({ length: count }, (_, i) => (i + round) % count)
  const choices = new Set([growing[round % growing.length]])
  const fresh = ids.filter((id) => !g.book[id])
  const pool = [...fresh.filter((i) => species[i].dream), ...fresh.filter((i) => !species[i].dream), ...ids]
  for (const id of pool) {
    choices.add(id)
    if (choices.size === 3) break
  }
  return [...choices]
}
export function accept(g: Game, id: number) {
  if (g.order.id !== -1 || !offers(g).includes(id)) return false
  g.order.id = id
  g.order.count = 0
  return true
}
export function cancelOrder(g: Game) {
  if (g.order.id < 0 || delivered(g)) return false
  g.order.id = -1
  g.order.count = 0
  return true
}
export function collectOrder(g: Game) {
  if (!delivered(g)) return 0
  const cash = orderReward(g.order.id)
  g.money += cash
  g.order = { id: -1, count: 0, completed: g.order.completed + 1 }
  return cash
}
