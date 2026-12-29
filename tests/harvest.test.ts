import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as sim from '../src/game.ts'
import { species } from '../src/species.ts'
import { decode } from '../src/save.ts'
import { accept, orderGoal, orderReward } from '../src/orders.ts'

test('全100種で水槽ごとの数量と単価が整数。初期クルマエビ5万匹×148円、2倍の日は1,480万円', () => {
  assert.equal(sim.DEBT, 30_000_000_000)
  for (const s of species) {
    assert.ok(Number.isInteger(s.batchSize) && s.batchSize >= 10000)
    assert.ok(Number.isInteger(s.unitPrice) && s.unitPrice > 0 && s.unitPrice < 100000)
  }
  const g = sim.start()
  assert.equal(species[0].batchSize, 50000)
  assert.equal(species[0].unitPrice, 148)
  assert.equal(sim.population(g), 150000)
  sim.tick(g, 7)
  assert.equal(g.waiting[0], 50000)
  assert.equal(g.sales, 0)
  assert.equal(g.book[0], 0)
  sim.tick(g)
  assert.equal(g.shipped, 50000)
  assert.equal(g.book[0], 50000)
  assert.equal(g.sales, 14800000)
  assert.equal(g.receipts[0].count, 50000)
  assert.equal(g.waiting[0], 0)
  assert.equal(sim.harvests(g), 1)
  assert.equal(sim.unlocked(g), 5)
  sim.tick(g, 16)
  assert.equal(sim.harvests(g), 4)
  assert.equal(sim.unlocked(g), 10)
})
test('同じ種類の水槽2基を同じトラックに載せても単価を二重に掛けない', () => {
  const g = sim.start()
  sim.switchSpecies(g, 1, 0)
  g.tanks[0].progress = 0.99
  g.tanks[1].progress = 0.99
  sim.tick(g, 4)
  assert.equal(g.waiting[0], 100000)
  assert.equal(sim.switchSpecies(g, 0, 3), true)
  assert.equal(g.waiting[0], 100000)
  sim.tick(g, 4)
  assert.equal(g.shipped, 100000)
  assert.equal(g.sales, 100000 * 296)
  assert.equal(g.receipts.length, 1)
  assert.equal(sim.harvests(g), 2)
  assert.equal(g.tanks[0].species, 3)
  assert.ok(g.tanks[0].progress > 0)
})
test('注文は引受後に出した匹数で達成し、お礼の金額と旧版の難易度を維持', () => {
  const g = sim.start()
  sim.tick(g, 24)
  assert.ok(accept(g, 0))
  assert.equal(orderGoal(0), 150000)
  assert.equal(orderReward(0), 54400000)
  sim.tick(g, 16)
  assert.equal(g.order.count, 50000)
  assert.ok(sim.quest({ ...g, stage: 3 }).current < 8)
})
test('日替わり境界で金色と普通の群れが混ざった明細を単価から復算できる', () => {
  const g = sim.start()
  g.time = 119
  g.day.care = 1
  g.waiting[1] = 100000
  g.seed = 891668965 // 次の2群のうち最初だけが金色になる状態
  sim.tick(g)
  const r = g.receipts[0]
  assert.equal(r.gold, 1)
  assert.equal(r.count, 100000)
  assert.equal(r.value, 50000 * species[1].unitPrice * 2 * 6)
  const lines = sim.saleLines(r)
  assert.equal(lines.length, 2)
  assert.equal(
    lines.reduce((n, l) => n + l.count * l.price, 0),
    r.value,
  )
  assert.deepEqual(
    lines.map((l) => l.price),
    [species[1].unitPrice * 2, species[1].unitPrice * 10],
  )
})
for (const version of [1, 2])
  test('旧セーブv' + version + 'を水槽単位から匹数に一度だけ移行', () => {
    const raw = readFileSync('tests/fixtures/save-v' + version + '.json', 'utf8')
    const old = JSON.parse(raw),
      g = decode(raw)!
    assert.equal(g.version, 3)
    assert.equal(g.money, old.money * (version === 1 ? 10000 : 1))
    assert.equal(g.debt, old.debt * (version === 1 ? 10000 : 1))
    assert.equal(sim.harvests(g), old.shipped)
    assert.deepEqual(
      g.book,
      old.book.map((n, i) => n * species[i].batchSize),
    )
    assert.deepEqual(
      g.waiting,
      old.waiting.map((n, i) => n * species[i].batchSize),
    )
    assert.equal(
      g.shipped,
      g.book.reduce((a, b) => a + b, 0),
    )
    assert.deepEqual(g.tanks, old.tanks)
    if (version === 2) {
      assert.equal(g.order.count, old.order.count * 50000)
      assert.equal(
        g.guide.receipt!.count,
        g.guide.receipt!.rows.reduce((n, r) => n + r.count, 0),
      )
      assert.equal(g.guide.receipt!.value, old.guide.receipt.value)
      assert.equal(g.sound, false)
    }
    assert.deepEqual(decode(JSON.stringify(g)), g)
  })
test('半端な群れや過剰な集荷待ちの数を読み込まない', () => {
  const g = sim.start()
  g.waiting[0] = 49999
  assert.equal(decode(JSON.stringify(g)), null)
  g.waiting[0] = 50000 * 25
  assert.equal(decode(JSON.stringify(g)), null)
})
test('画面に示す数量は万匹・億匹を正確に表記、売上は単価×実数', async () => {
  const { quantity } = await import('../src/species.ts')
  assert.equal(quantity(25000), '2.5万匹')
  assert.equal(quantity(100000000), '1億匹')
  assert.equal(quantity(50000), '5万匹')
  assert.equal(quantity(12345), '12,345匹')
  const g = sim.start()
  assert.equal(sim.unitPrice(g, 0), 296)
  sim.tick(g, 60)
  sim.beginDay(g, 'farm')
  assert.equal(sim.unitPrice(g, 0), 148)
})
test('音量と各チャンネルのON/OFFを記録し、範囲外の音量を拒否', () => {
  const g = sim.start()
  g.audio.musicVolume = 0
  g.audio.effectsVolume = 83
  g.audio.effects = false
  assert.deepEqual(decode(JSON.stringify(g)), g)
  g.audio.musicVolume = 101
  assert.equal(decode(JSON.stringify(g)), null)
})
