import { species } from '../src/species.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../src/game.ts'
import { decode } from '../src/save.ts'
import { MAN, OKU } from '../src/money.ts'
const { start, tick, summary, care } = game
test('第1便の売上から種苗・運送費を引き、利用料は電気代控除後に加算', () => {
  const g = start(),
    cash = g.money
  tick(g, 8)
  assert.equal(g.sales, 1480 * MAN)
  assert.equal(g.fees, 480 * MAN)
  assert.equal(g.day.power, 400 * MAN)
  assert.equal(g.day.stock, 555 * MAN)
  assert.equal(g.money, cash + 1005 * MAN)
  assert.equal(g.receipts[0].cost, 555 * MAN)
})
test('手放しだと60秒で決算し、進行も入出金も止まる。赤字で詰まない', () => {
  const g = start()
  tick(g, 6000)
  assert.equal(g.time, 60)
  assert.ok(g.day.closed)
  assert.equal(g.money - 1.2 * OKU, game.netProfit(g.day))
  assert.equal(g.record, g.fees + g.sales)
  const snapshot = structuredClone(g)
  tick(g, 1000)
  assert.deepEqual(g, snapshot)
  assert.deepEqual(decode(JSON.stringify(g)), g)
  g.money = 0
  assert.equal(game.beginDay(g, 'rush'), false)
  assert.equal(game.beginDay(g, 'cloud'), true)
  assert.equal(game.beginDay(g, 'farm'), false)
  tick(g, 1)
  assert.ok(g.money > 0)
})
test('契約によってサーバー収益と熱、仕入れ率が変わる', () => {
  const a = start(),
    b = start()
  tick(a, 60)
  tick(b, 60)
  game.beginDay(a, 'cloud')
  game.beginDay(b, 'farm')
  assert.ok(summary(a).heat < summary(b).heat)
  assert.ok(summary(a).net > summary(b).net)
  assert.ok(game.stockCost(a, 1) > game.stockCost(b, 1))
  assert.equal(game.allocate(a)[0] < 1, true)
  assert.equal(game.allocate(b)[0], 1)
})
test('特急便は保証金を前払いし、契約期間に指定の種類を届けて初めてボーナスを得る', () => {
  const g = start()
  tick(g, 60)
  const offer = game.rushOffer(g)
  const cash = g.money
  assert.equal(game.beginDay(g, 'rush'), true)
  assert.equal(g.money, cash - offer.deposit)
  g.tanks.forEach((t) => (t.species = offer.id))
  care(g, 'feed')
  tick(g, 60)
  assert.ok(g.day.delivered >= offer.goal)
  assert.equal(g.day.contractIncome, offer.reward)
  assert.equal(g.money - cash, game.netProfit(g.day))
  const failed = start()
  tick(failed, 60)
  game.beginDay(failed, 'rush')
  failed.tanks.forEach((t) => (t.species = 0))
  tick(failed, 60)
  assert.equal(failed.day.contractIncome, 0)
})
test('餌切れ・汚れは水槽ごとに表示でき、世話で再開する', () => {
  const g = start()
  g.tanks[0].food = 0
  g.tanks[1].water = 24
  const p = g.tanks.map((t) => t.progress)
  tick(g)
  assert.equal(g.tanks[0].progress, p[0])
  assert.equal(g.tanks[1].progress, p[1])
  assert.ok(g.tanks[2].progress > p[2])
  care(g, 'feed')
  care(g, 'clean')
  tick(g)
  assert.ok(g.tanks[0].progress > p[0])
  assert.ok(g.tanks[1].progress > p[1])
})
test('自動返済・手動返済どちらでも初めて完済した秒数が固定される', () => {
  for (const auto of [true, false]) {
    const g = start()
    g.auto = auto
    g.debt = 10
    tick(g, 10)
    if (!auto) game.repay(g, 10)
    assert.equal(g.clearedAt, auto ? 1 : 10)
    tick(g, 10)
    assert.equal(g.clearedAt, auto ? 1 : 10)
  }
})
test('保存データの営業状態、契約、完済日を検査する', () => {
  const g = start()
  assert.equal(decode(JSON.stringify({ ...g, day: null })), null)
  assert.equal(decode(JSON.stringify({ ...g, day: { ...g.day, closed: true } })), null)
  assert.equal(decode(JSON.stringify({ ...g, day: { ...g.day, target: -2 } })), null)
  assert.equal(decode(JSON.stringify({ ...g, clearedAt: -1 })), null)
  tick(g, 60)
  game.beginDay(g, 'rush')
  assert.deepEqual(decode(JSON.stringify(g)), g)
})
test('営業計画の純利益を比較。契約更新なしの所持金は1分と10分で同額', () => {
  const one = start(),
    idle = start(),
    active = start()
  tick(one, 60)
  tick(idle, 600)
  for (let d = 0; d < 10; d++) {
    if (d) game.beginDay(active, 'farm')
    care(active, 'feed')
    care(active, 'clean')
    tick(active, 60)
  }
  assert.equal(one.money, idle.money)
  assert.ok(active.money > 2 * idle.money)
})
test('日末の決算・共有・ガイドは営業を終えた日を示し、入金待ちには誘導しない', async () => {
  const { dayNumber, dayRevenue } = game
  const g = start()
  tick(g, 60)
  assert.equal(dayNumber(g), 1)
  assert.equal(dayRevenue(g), g.fees + g.sales)
  const { instruction } = await import('../src/guide.ts')
  g.money = 0
  const tip = instruction(g, { mode: 'rack' })
  assert.equal(tip.action, 'daily')
  game.beginDay(g, 'cloud')
  assert.equal(dayNumber(g), 2)
  assert.equal(dayRevenue(g), 0)
})
test('25種類同時出荷でも画面の手取りは履歴の件数制限に影響されない', () => {
  const g = start()
  g.tanks = Array.from({ length: 25 }, (_, i) => ({ ...g.tanks[0], species: i, id: i, progress: 0 }))
  for (let i = 0; i < 25; i++) g.waiting[i] = species[i].batchSize
  const { day } = g
  const prev = { sales: g.sales, cost: day.stock }
  tick(g, 8)
  assert.equal(g.receipts.length, 24)
  assert.equal(game.harvestIncome(g, prev), g.sales - day.stock)
})
