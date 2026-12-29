import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../src/game.ts'
import { command } from '../src/race.ts'
import { decode } from '../src/save.ts'
import { trade } from './trade.ts'
import { clearRun } from './winner.ts'
test('最初の収穫が4pt。一括研究は一度だけで、ポイントを使い切っても自動化を維持', async () => {
  const { balance, study } = await import('../src/research.ts')
  const g = game.start()
  assert.equal(balance(g), 0)
  assert.ok(!study(g, 'starter'))
  game.tick(g, 8)
  assert.equal(balance(g), 4)
  assert.ok(command(g, 'study:starter'))
  assert.equal(balance(g), 0)
  assert.ok(!study(g, 'starter'))
  assert.ok(g.feeder && g.lab.autoClean)
  assert.deepEqual(decode(JSON.stringify(g)), g)
})
test('自動お世話は増設した水槽にも及び、手作業なしで10営業日後も全水槽が成長する', () => {
  const g = game.start()
  game.tick(g, 8)
  assert.equal(command(g, 'study:starter'), true)
  game.buy(g, 'tank', 4)
  trade(g, 600)
  assert.ok(g.lab.fed > 20 && g.lab.cleaned > 4)
  assert.ok(g.tanks.every((t) => t.water > 50 && t.food >= 35))
  assert.ok(g.careCost > 0)
  assert.ok(command(g, 'robot:clean'))
  assert.equal(g.lab.autoClean, false)
  assert.ok(command(g, 'robot:clean'))
})
test('研究による費用削減・生育の加速・ブースト自動化に上限があり再計算できる', async () => {
  const { balance, study, prices, levelCap } = await import('../src/research.ts')
  const g = game.start()
  game.tick(g, 8)
  study(g, 'starter')
  trade(g, 1200)
  const old = prices(g)
  const oldRate = game.growth(g.tanks[0], 1, g)
  assert.ok(study(g, 'feed'))
  assert.ok(prices(g).feed < old.feed)
  assert.ok(study(g, 'growth'))
  assert.ok(game.growth(g.tanks[0], 1, g) > oldRate)
  assert.ok(command(g, 'study:boost'))
  trade(g, 150)
  assert.ok(g.bursts > 0)
  assert.ok(balance(g) >= 0)
  assert.equal(study(g, 'missing'), false)
  trade(g, 3600)
  while (study(g, 'feed')) {}
  assert.equal(g.lab.feed, levelCap('feed'))
  assert.ok(!study(g, 'feed'))
  assert.equal(decode(JSON.stringify({ ...g, lab: { ...g.lab, feed: 99 } })), null)
})
test('資金不足の自動処理は未払いにならず、残金が戻ると再開', () => {
  const g = game.start()
  game.tick(g, 8)
  assert.ok(command(g, 'study:starter'))
  g.tanks[0].food = 0
  g.tanks[0].water = 20
  g.money = 0
  game.tick(g)
  assert.equal(g.tanks[0].food, 0)
  assert.equal(g.careCost, 0)
  g.money = 1e8
  game.tick(g)
  assert.equal(g.tanks[0].water, 100)
  assert.equal(g.tanks[0].food, 100)
})
test('開業日の1分はそのまま。2日目以降は1営業3分で、完済時刻の単位も同じ', () => {
  const g = game.start()
  assert.equal(game.elapsed(8), 8)
  assert.equal(game.elapsed(60), 60)
  assert.equal(game.elapsed(120), 240)
  game.tick(g, 60)
  game.beginDay(g, 'farm')
  game.tick(g, 10)
  g.money = game.DEBT
  game.repay(g, g.money)
  assert.equal(g.clearedAt, 90)
  assert.equal(game.secondsLeft(g, 0), 150)
  const won = clearRun()
  assert.equal(won.clearedAt, game.elapsed(won.time))
})

test('自動お世話は実際に作動した水槽だけに演出を出す。再計算結果は同じ', () => {
  const g = game.start()
  game.tick(g, 8)
  command(g, 'study:starter')
  g.tanks[0].food = 51
  g.tanks[1].water = 60
  const copy = structuredClone(g),
    events = []
  game.tick(g, 1, (id, type) => events.push([id, type]))
  game.tick(copy)
  assert.deepEqual(events, [
    [0, 'feed'],
    [1, 'clean'],
  ])
  assert.deepEqual(g, copy)
})
test('初日の最後に使った熱ブーストが翌日に続く時間を秒数に直す', () => {
  const g = game.start()
  game.tick(g, 55)
  assert.equal(game.durationFor(g, 15), 35)
  assert.equal(game.durationFor(g, 1), 1)
  game.tick(g, 5)
  assert.equal(game.durationFor(g, 10), 30)
})
test('まとめて入れ替えは研究後のみ。成長の浅い3基を選び、注文種と同じ種類は残す', () => {
  const g = game.start()
  game.tick(g, 8)
  assert.deepEqual(game.switchTargets(g, 3), [])
  command(g, 'study:starter')
  game.buy(g, 'tank', 3)
  game.buy(g, 'tank', 4)
  g.order.id = 2
  g.tanks[3].species = 3
  g.tanks[4].progress = 0.21
  g.tanks[0].progress = 0.17
  g.tanks[1].progress = 0.5
  assert.deepEqual(
    game.switchTargets(g, 3).map((t) => t.id),
    [0, 4, 1],
  )
  assert.deepEqual(game.switchTargets(g, 5), [])
})
