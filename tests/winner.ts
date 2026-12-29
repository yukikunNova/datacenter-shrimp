import { start, tick, quest, capacity, summary, unlocked } from '../src/game.ts'
import { command } from '../src/race.ts'
import { species } from '../src/species.ts'

export function clearRun(auto = false) {
  const g = start()
  const act = (s: string) => command(g, s)
  if (auto) act('auto')
  act('feeder')
  act('improve')
  for (let t = 0; t < 6000; t++) {
    if (g.day.closed) act('plan:farm')
    tick(g)
    if (!g.debt) break
    if (!auto && g.money >= g.debt) {
      act('pay:' + g.debt)
      break
    }
    if (t % 6) continue
    if (g.charge >= 100) act('boost')
    if (quest(g).ready) act('mission')
    if (g.guide.receipt && !g.guide.paid) act('settle:keep')
    if (g.racks.length < 80 && summary(g).free < 20) {
      if (capacity(g, 'rack') === g.racks.length) act('extend:floor')
      else act('buy:rack:' + g.racks.length)
    } else if (g.tanks.length < 60) {
      if (capacity(g, 'tank') === g.tanks.length) act('extend:farm')
      else act('buy:tank:' + g.tanks.length)
    }
    const options = species.slice(0, unlocked(g))
    const target = options.filter((s) => !g.book[s.id] && !g.tanks.some((t) => t.species === s.id)).at(-1)
    const tank = g.tanks.find((t) => g.book[t.species] && t.progress < 0.45)
    if (tank && target) act('change:' + target.id + ':' + tank.id)
  }
  return g
}
