import { balance } from '../src/research.ts'
import {
  start,
  tick,
  nextStep,
  summary,
  market,
  switchTargets,
  capacity,
  quest,
  unlocked,
  price,
  upgradeCost,
} from '../src/game.ts'
import { command, verify, proofOf } from '../src/race.ts'
import { offers, delivered } from '../src/orders.ts'
import { species } from '../src/species.ts'

export type Style = 'relaxed' | 'learning' | 'regular' | 'experienced' | 'speedrun' | 'market'
const policies = {
  market: { interval: 6, cap: 20, boost: 6, change: 1 },
  relaxed: { interval: 36, cap: 10, boost: 180, change: 6 },
  learning: { interval: 29, cap: 14, boost: 120, change: 4 },
  regular: { interval: 20, cap: 16, boost: 90, change: 3 },
  experienced: { interval: 10, cap: 22, boost: 25, change: 2 },
  speedrun: { interval: 6, cap: 30, boost: 15, change: 1 },
}
/** 自然に進むゲーム内時計と操作の仮定を分ける。ゲーム本体で検算できるコマンドだけを使う。 */
export function simulate(style: Style, offset = 0) {
  const g = start(),
    policy = policies[style]

  const skilled = style === 'experienced' || style === 'speedrun'
  const act = (key: string) => command(g, key)
  const trader = style === 'market'
  act('buy:rack:5')
  act('buy:tank:3')
  act('feed')
  act('clean')
  for (let i = 0; i < 18000; i++) {
    const d = Math.floor(g.time / 60) + 1
    if (g.day.closed) {
      act('plan:' + (skilled || trader || d % 3 !== 0 ? 'farm' : 'cloud'))
    }
    tick(g)
    if (g.debt === 0) break
    if (nextStep(g) === 'invoice') {
      act('settle:' + (skilled || trader ? 'keep' : 'pay'))
      act('study:starter')
    }
    if (trader) {
      if (g.money >= g.debt && g.time % 5 === 0) {
        act('pay:' + g.debt)
        break
      }
      if (g.time < 8 || (i + offset) % policy.interval) continue
      if (g.charge >= 100) act('boost')
      if (!g.lab.boost) act('study:boost')
      else for (const k of ['growth', 'feed', 'boost', 'clean']) if (act('study:' + k)) break
      if (g.guide.paid && quest(g).ready) act('mission')
      if (i % 60 < policy.interval) {
        if (delivered(g)) act('collectOrder')
        const first = offers(g)[0]
        if (g.order.id === -1 && first !== undefined) act('accept:' + first)
        const wanted = unlocked(g) - 5 + market(g)
        for (const t of switchTargets(g, wanted)) act('change:' + wanted + ':' + t.id)
      }
      if (g.money > 12e8 && g.money < g.debt) act('pay:1000000000')
      for (let j = 0; j < 3; j++) {
        const heat = summary(g).free
        const kind = heat < 0 || (heat < 12 && g.tanks.length < policy.cap) ? 'rack' : 'tank'
        const units = kind === 'rack' ? g.racks : g.tanks
        const next = units.reduce((a, b) => (a.level <= b.level ? a : b))
        if (g.tanks.length >= policy.cap && heat >= 0 && next.level >= 2) break
        if (next.level < 2 && upgradeCost(next.level) < price(g, kind)) act('upgrade:' + kind + ':' + next.id)
        else if (capacity(g, kind) === units.length) act(kind === 'rack' ? 'extend:floor' : 'extend:farm')
        else act('buy:' + kind + ':' + units.length)
      }
      continue
    }
    if (i % 60 === 14) {
      if (!g.lab.boost && balance(g) >= 80) act('study:boost')
      if (g.lab.boost) for (const k of ['feed', 'clean', 'growth', 'boost']) if (act('study:' + k)) break
    }
    if (g.money >= g.debt && g.time % 10 === 0) {
      act('pay:' + g.debt)
      break
    }
    if (i % 60 === 12) {
      if (!g.feeder) act('feeder')
      if (!g.lab.autoClean && g.filter === 1 && g.money >= 8e7) act('improve')
      if (!g.lab.autoClean && g.tanks.some((t) => t.water <= 55)) act('clean')
      if (delivered(g)) act('collectOrder')
      if (g.order.id === -1 && d % 2 === 0) {
        const first = offers(g)[0]
        if (first !== undefined) act('accept:' + first)
      }
    }
    if (i % policy.boost === 0 && g.charge >= 100) act('boost')
    if ((i + offset) % policy.interval) continue
    if (g.guide.paid && quest(g).ready) act('mission')
    const heat = summary(g).free
    const kind = heat < 12 ? 'rack' : 'tank'
    const units = kind === 'rack' ? g.racks : g.tanks
    if (g.tanks.length < policy.cap || heat < 0) {
      if (capacity(g, kind) === units.length) act(kind === 'rack' ? 'extend:floor' : 'extend:farm')
      else if (g.money >= price(g, kind)) act('buy:' + kind + ':' + units.length)
    } else if (g.money >= g.debt * 0.55) {
      if (g.debt > 10e8 && g.money >= 10e8 && !skilled) act('pay:1000000000')
    } else if (g.tanks.some((t) => t.level < 2) && g.money >= upgradeCost(1)) {
      act('upgrade:tank:' + g.tanks.find((t) => t.level < 2)!.id)
    }
    if (d % policy.change === 0 && (skilled || i % 60 < policy.interval)) {
      const target = species
        .slice(0, unlocked(g))
        .filter((s) => !g.book[s.id] && !g.tanks.some((t) => t.species === s.id))
      const tank = g.tanks.filter((t) => g.book[t.species]).sort((a, b) => a.progress - b.progress)[0]
      if (target.length && tank) act('change:' + target.at(-1)!.id + ':' + tank.id)
    }
  }
  return g
}
export function play(style: Style, offset = 0) {
  const g = simulate(style, offset)
  const proof = proofOf(g)
  const views = g.actions?.filter(([, key]) => !/^(plan|buy|boost|mission):?/.test(key)).length ?? 0
  const skilled = style === 'experienced' || style === 'speedrun'
  const speed = skilled ? 2 : 1
  const playMin = (g.clearedAt ?? 0) / 60 / speed
  const menuMin =
    (skilled || style === 'market'
      ? (g.actions?.length ?? 0) * 1.4 + views * 2
      : (g.actions?.length ?? 0) * 2.8 + views * 4) / 60
  return {
    style,
    speed,
    playMin,
    menuMin,
    minute: playMin + menuMin,
    robot: g.lab.fed + g.lab.cleaned,
    seconds: g.clearedAt,
    day: g.time / 60,
    choices: g.actions?.length,
    views,
    racks: g.racks.length,
    tanks: g.tanks.length,
    order: g.order.completed,
    kinds: g.book.filter(Boolean).length,
    valid: !!verify(proof),
  }
}
if (import.meta.main) {
  for (const s of Object.keys(policies)) {
    const runs = Array.from({ length: 12 }, (_, i) => play(s as Style, i))
    const range = (get: (r: (typeof runs)[number]) => number) => {
      const data = runs.map(get)
      return Math.min(...data).toFixed(1) + '〜' + Math.max(...data).toFixed(1)
    }
    console.log(
      s,
      '×' + runs[0].speed,
      '営業 ' + range((r) => r.playMin) + '分',
      '操作込み ' + range((r) => r.minute) + '分',
      '操作 ' + range((r) => r.choices ?? 0),
      '検算 ' + runs.filter((r) => r.valid).length + '/' + runs.length,
    )
  }
}
