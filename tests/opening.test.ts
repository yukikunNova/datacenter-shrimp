import { trade } from './trade.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  start,
  DEBT,
  tick,
  price,
  summary,
  care,
  careQuote,
  buy,
  quest,
  repay,
  bonus,
  claim,
  upgradeCost,
} from '../src/game.ts'
import { decode } from '../src/save.ts'
import { species } from '../src/species.ts'
import { postText, invite, challenge } from '../src/share.ts'
const MAN = 10000,
  OKU = 1e8
test('初期残高は300億円。利用料・費用・報酬・出荷と自動返済が同じ円単位', () => {
  const g = start()
  assert.equal(DEBT, 300 * OKU)
  assert.equal(g.debt, DEBT)
  assert.equal(g.money, 12000 * MAN)
  assert.equal(summary(g).rate, 60 * MAN)
  assert.equal(price(g, 'rack'), 3000 * MAN)
  assert.equal(price(g, 'tank'), 2500 * MAN)
  assert.equal(quest(g).reward, 1500 * MAN)
  assert.equal(upgradeCost(1), 4000 * MAN)
  assert.equal(careQuote(g, 'feed', 0).cost, 120 * MAN)
  assert.equal(careQuote(g, 'clean', 0).cost, 180 * MAN)
  assert.equal(species[0].unitPrice * species[0].batchSize, 740 * MAN)
  g.auto = true
  tick(g, 8)
  assert.equal(g.sales, 1480 * MAN)
  assert.equal(g.debt, DEBT - 301.5 * MAN)
  assert.equal(g.money, 12000 * MAN + 703.5 * MAN)
  assert.match(postText(g), /300億/)
})
test('以前のセーブとバックアップは金額と匹数を一度換算し、経過と支払比率を維持', () => {
  const g = start()
  tick(g, 8)
  const old = {
    ...g,
    version: 1,
    book: g.book.map((n, i) => n / species[i].batchSize),
    shipped: 1,
    debt: 2400000,
    money: 12345,
    fees: 480,
    careCost: 120,
    sales: 1480,
    today: 1960,
    record: 10400,
    receipts: [{ ...g.receipts[0], count: 1, value: 1480 }],
    guide: undefined,
  }
  const next = decode(JSON.stringify(old))!
  assert.equal(next.version, 3)
  assert.equal(next.debt, 240 * OKU)
  assert.equal(bonus(next), 1)
  assert.equal(next.money, 12345 * MAN)
  assert.equal(next.sales, 1480 * MAN)
  assert.equal(next.careCost, 120 * MAN)
  assert.equal(next.fees, 480 * MAN)
  assert.equal(next.record, 10400 * MAN)
  assert.equal(next.today, 1960 * MAN)
  assert.equal(next.receipts[0].value, 1480 * MAN)
  assert.deepEqual(next.book, g.book)
  assert.deepEqual(next.tanks, old.tanks)
  assert.deepEqual(decode(JSON.stringify(next)), next)
  assert.equal(decode(JSON.stringify({ ...old, debt: 3000001 })), null)
  assert.equal(decode(JSON.stringify({ ...old, debt: 0 }))?.debt, 0)
  assert.equal(challenge('?record=12300'), 12300 * MAN)
  assert.equal(challenge(new URL(invite(next)).search), 10400 * MAN)
})
test('億と万を使った正確な料金、端数、小画面用の表記', async () => {
  const { yen, compactYen } = await import('../src/money.ts')
  assert.equal(yen(300 * OKU), '300億円')
  assert.equal(yen(10020 * MAN), '1億20万円')
  assert.equal(yen(360 * MAN), '360万円')
  assert.equal(yen(123456789), '1億2,345万6,789円')
  assert.equal(yen(0), '0円')
  assert.equal(compactYen(12000 * MAN), '1億2,000万')
  assert.equal(compactYen(DEBT), '300億')
})

test('順序が前後しても実際のお世話と出荷で完了し、開業祝いを二度受け取れない', async () => {
  const { nextStep, settleOpening } = await import('../src/game.ts')
  const g = start()
  assert.equal(nextStep(g), 'rack')
  buy(g, 'tank', 4)
  care(g, 'feed')
  tick(g, 16)
  assert.equal(g.guide.receipt, null)
  assert.equal(settleOpening(g, true), false)
  buy(g, 'rack', 5)
  assert.equal(nextStep(g), 'clean')
  care(g, 'clean')
  assert.equal(nextStep(g), 'ship')
  tick(g, 16)
  const sale = g.guide.receipt
  assert.ok(sale)
  const total = g.receipts.filter((r) => r.time === sale.time)
  assert.equal(
    total.reduce((x, r) => x + r.value, 0),
    sale.value,
  )
  assert.equal(
    total.reduce((x, r) => x + r.count, 0),
    sale.count,
  )
  assert.equal(nextStep(g), 'invoice')
  tick(g, 200)
  assert.deepEqual(g.guide.receipt, sale)
  const cash = g.money
  assert.equal(settleOpening(g, true), true)
  assert.equal(g.debt, 299 * OKU)
  assert.equal(g.money, cash)
  assert.equal(nextStep(g), 'complete')
  assert.equal(settleOpening(g, false), false)
  assert.equal(g.money, cash)
  assert.deepEqual(decode(JSON.stringify(g)), g)
})
test('スキップ後の再開・セーブ復元と、完済済みでも受け取れる設備資金', async () => {
  const { nextStep, settleOpening } = await import('../src/game.ts')
  const g = start()
  g.guide.show = false
  buy(g, 'rack', 5)
  buy(g, 'tank', 3)
  assert.equal(nextStep(g), 'feed')
  const saved = decode(JSON.stringify(g))!
  assert.ok(!saved.guide.show)
  saved.guide.show = true
  assert.equal(nextStep(saved), 'feed')
  saved.feeder = true
  saved.filter = 2
  tick(saved, 80)
  assert.equal(nextStep(saved), 'invoice')
  saved.debt = 0
  const cash = saved.money
  assert.equal(settleOpening(saved, true), false)
  assert.ok(settleOpening(saved, false))
  assert.equal(saved.money, cash + OKU)
})
test('すでに達成したミッションは一度に精算。何を達成したか返す', async () => {
  const { claimReady } = await import('../src/game.ts')
  const g = start()
  buy(g, 'rack', 5)
  buy(g, 'tank', 3)
  care(g, 'feed')
  const m = g.money
  const wins = claimReady(g)
  assert.equal(wins.length, 3)
  assert.equal(wins[0].name, 'サーバーを1台増やそう')
  assert.equal(g.money, m + 5000 * MAN)
  assert.deepEqual(claimReady(g), [])
})

test('宇宙の注文は育成可能な3択で、引き受けた後の対象の出荷だけを数える', async () => {
  const { offers, accept, collectOrder, orderReward } = await import('../src/orders.ts')
  const g = start()
  assert.equal(offers(g).length, 0)
  tick(g, 24)
  const choices = offers(g)
  assert.equal(new Set(choices).size, 3)
  assert.ok(choices.includes(0) && choices.includes(5))
  assert.ok(!accept(g, 99))
  assert.ok(accept(g, 5))
  assert.ok(!accept(g, 0))
  assert.equal(g.order.count, 0)
  tick(g, 32)
  assert.equal(g.order.count, 0)
  assert.equal(collectOrder(g), 0)
  const { switchSpecies } = await import('../src/game.ts')
  switchSpecies(g, 0, 5)
  g.feeder = true
  g.filter = 2
  trade(g, 40)
  assert.ok(g.order.count > 0)
  const save = decode(JSON.stringify(g))!
  assert.deepEqual(save.order, g.order)
  trade(save, 320)
  const expected = orderReward(save.order.id)
  const money = save.money
  assert.ok(expected > 0)
  assert.equal(collectOrder(save), expected)
  assert.equal(save.money, money + expected)
  assert.equal(save.order.completed, 1)
  assert.equal(collectOrder(save), 0)
  assert.notDeepEqual(offers(save), choices)
  assert.equal(decode(JSON.stringify({ ...g, order: { ...g.order, id: 500 } })), null)
})
test('注文をやめても水槽・出荷額は失わず、達成済みは破棄しない', async () => {
  const { offers, accept, cancelOrder } = await import('../src/orders.ts')
  const g = start()
  tick(g, 40)
  accept(g, offers(g)[0])
  const before = g.sales
  assert.ok(cancelOrder(g))
  assert.equal(before, g.sales)
  assert.equal(g.order.id, -1)
  accept(g, 0)
  g.feeder = true
  g.filter = 2
  trade(g, 240)
  assert.ok(!cancelOrder(g))
})
test('開業明細には該当便の種別ごとの内訳を残し、売上と突き合わせる', () => {
  const g = start()
  buy(g, 'rack', 5)
  buy(g, 'tank', 3)
  care(g, 'feed')
  care(g, 'clean')
  g.tanks.forEach((t) => (t.progress = 0.99))
  tick(g, 8)
  const receipt = g.guide.receipt!
  assert.equal(receipt.rows.length, 3)
  assert.equal(
    receipt.rows.reduce((n, r) => n + r.count, 0),
    200000,
  )
  assert.equal(
    receipt.rows.reduce((n, r) => n + r.value, 0),
    receipt.value,
  )
  assert.deepEqual(decode(JSON.stringify(g)), g)
  receipt.rows[0].value += 1
  assert.equal(decode(JSON.stringify(g)), null)
})
test('建てる前にどちらの値が変わるか示す', async () => {
  const { buildEffect } = await import('../src/guide.ts')
  const g = start()
  assert.match(buildEffect(g, 'rack'), /発生 50→60 kW/)
  buy(g, 'rack', 5)
  assert.match(buildEffect(g, 'tank'), /使用 39→51 kW/)
})
test('不足の影響と、不足解消への最短の経路を出す', async () => {
  const { buildEffect, heatFix } = await import('../src/guide.ts')
  const g = start()
  assert.match(buildEffect(g, 'tank'), /1 kW不足・成長が遅くなる/)
  buy(g, 'tank', 3)
  assert.equal(heatFix(g).key, 'jump:rack')
  buy(g, 'rack', 5)
  buy(g, 'tank', 4)
  assert.equal(heatFix(g).key, 'unit:rack:0')
  for (const r of g.racks) r.level = 5
  assert.equal(heatFix(g).key, 'expand')
})
