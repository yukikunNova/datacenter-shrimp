import { trade } from './trade.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  start,
  tick,
  care,
  summary,
  buy,
  price,
  expand,
  allocate,
  upgrade,
  switchSpecies,
  repay,
  quest,
  claim,
  burst,
  unlocked,
  slots,
  DEBT,
} from '../src/game.ts'
import { species } from '../src/species.ts'
import { decode, save, load } from '../src/save.ts'

test('100種類。種ごとに名前、絵の組合せ、育成条件を持つ', () => {
  assert.equal(species.length, 100)
  assert.equal(new Set(species.map((s) => s.name)).size, 100)
  assert.equal(new Set(species.map((s) => s.form + s.color)).size, 100)
  assert.ok(species.some((s) => s.temp > 30 && s.dream))
  for (const s of species) assert.ok(s.seconds > 6 && s.unitPrice > 0 && s.heat > 0 && s.note)
})
test('放置中に利用料が入り、トラック到着時に売上が一度だけ入る', () => {
  const g = start(),
    before = g.money,
    rate = summary(g).net
  tick(g, 1)
  assert.equal(g.money, before + rate)
  assert.equal(g.shipped, 0)
  tick(g, 12)
  assert.ok(g.shipped >= 1)
  assert.equal(g.money, before + rate * 13 + g.sales - g.day.stock)
  assert.equal(
    g.shipped,
    g.book.reduce((a, b) => a + b, 0),
  )
  assert.ok(g.sales > 0)
})
test('建設は空き区画にだけ可能で費用と発熱が変わる', () => {
  const g = start(),
    empty = slots(g, 'rack').find((id) => !g.racks.some((r) => r.id === id))!
  const m = g.money,
    cost = price(g, 'rack'),
    heat = summary(g).heat
  assert.ok(buy(g, 'rack', empty))
  assert.equal(g.money, m - cost)
  assert.ok(summary(g).heat > heat)
  assert.equal(buy(g, 'rack', empty), false)
  assert.equal(buy(g, 'tank', 500), false)
  g.money = 0
  assert.equal(expand(g, 'farm'), false)
  assert.equal(upgrade(g, 'rack', empty), false)
  assert.equal(g.money, 0)
})
test('宇宙熱転送は別の階にも届き、熱不足のときに配分を変更できる', () => {
  const g = start()
  g.money = 1e10
  for (const id of slots(g, 'tank')) if (!g.tanks.some((t) => t.id === id)) buy(g, 'tank', id)
  const before = allocate(g)
  assert.ok(before.every((n) => n < 1))
  g.priority = g.tanks[0].id
  assert.equal(allocate(g)[0], 1)
  assert.ok(allocate(g)[1] < before[1])
  assert.ok(expand(g, 'floor') && buy(g, 'rack', 6))
  assert.ok(allocate(g)[1] > before[1])
  assert.ok(upgrade(g, 'rack', 6))
  assert.ok(upgrade(g, 'tank', 0))
})
test('水槽の入れ替え、未解放の拒否、成長リセット', () => {
  const g = start()
  assert.ok(!switchSpecies(g, 0, 99))
  assert.ok(switchSpecies(g, 0, 1))
  assert.equal(g.tanks[0].progress, 0)
  assert.equal(g.tanks[0].species, 1)
  g.feeder = true
  g.filter = 3
  trade(g, 50000)
  assert.equal(unlocked(g), 100)
  assert.ok(switchSpecies(g, 0, 99))
  trade(g, 200)
  assert.ok(g.book[99] > 0)
})
test('返済は残債まで。自動返済後も経営を続行できる', () => {
  const g = start()
  const m = g.money
  assert.equal(repay(g, m * 2), false)
  assert.equal(repay(g, m), true)
  assert.equal(g.debt, DEBT - m)
  g.auto = true
  trade(g, 300000, 'cloud')
  assert.equal(g.debt, 0)
  assert.ok(g.money > 0)
  assert.equal(repay(g, 1), false)
})
test('目標の二重取りを防ぎ、余熱のブーストが切れる', () => {
  const g = start()
  assert.ok(!claim(g))
  trade(g, 120)
  if (!quest(g).ready) buy(g, 'rack', 5)
  assert.ok(quest(g).ready)
  const old = g.money
  assert.ok(claim(g))
  assert.ok(g.money > old)
  assert.ok(!claim(g))
  assert.ok(burst(g))
  assert.ok(!burst(g))
  trade(g, 20)
  assert.equal(g.boost, 0)
})
test('階・養殖場に固定上限がなく、拡張後も選択できる', () => {
  const g = start()
  g.money = 1e15
  for (let i = 0; i < 200; i++) {
    assert.ok(expand(g, 'floor'))
    assert.ok(expand(g, 'farm'))
  }
  assert.ok(buy(g, 'rack', slots(g, 'rack').at(-1)!))
  assert.ok(buy(g, 'tank', slots(g, 'tank').at(-1)!))
  assert.ok(!buy(g, 'rack', -1))
})
test('状態と途中の出荷を復元し、壊れたセーブは退避して前回分を読む', () => {
  const g = start()
  tick(g, 11)
  assert.deepEqual(decode(JSON.stringify(g)), g)
  assert.equal(decode('no'), null)
  assert.equal(decode(JSON.stringify({ ...g, tanks: [{ species: -1 }] })), null)
  const db = new Map<string, string>()
  const storage = {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
  }
  assert.ok(save(storage, g))
  const key = [...db.keys()][0]
  tick(g, 10)
  assert.ok(save(storage, g))
  assert.equal(load(storage).game.money, g.money)
  db.set(key, 'xxx')
  const backup = load(storage)
  assert.ok(backup.warning)
  assert.equal(backup.game.time, 11)
  assert.equal(
    save(
      {
        getItem: () => null,
        setItem: () => {
          throw Error()
        },
      },
      g,
    ),
    false,
  )
})

test('餌が成長を早め、食べ残しで水が汚れ、ろ過すると戻る', async () => {
  const { care, condition } = await import('../src/game.ts')
  const g = start(),
    t = g.tanks[0],
    other = g.tanks[1]
  tick(g, 36)
  const water = t.water,
    old = condition(t),
    money = g.money
  assert.ok(care(g, 'feed', t.id))
  assert.equal(t.food, 100)
  assert.ok(t.water < water)
  assert.ok(condition(t) > old)
  assert.ok(g.money < money)
  assert.equal(care(g, 'feed', t.id), false)
  const food = other.food
  assert.ok(care(g, 'clean', t.id))
  assert.equal(t.water, 100)
  assert.equal(other.food, food)
  g.money = 0
  assert.equal(care(g, 'feed'), false)
})
test('一括給餌、自動給餌と循環ろ過の強化で放置時にも健康を維持', async () => {
  const { care, improveFilter } = await import('../src/game.ts')
  const g = start()
  trade(g, 200)
  const base = g.tanks[0].water
  assert.ok(care(g, 'feed'))
  assert.ok(g.tanks.every((t) => t.food === 100))
  g.feeder = true
  assert.ok(improveFilter(g))
  trade(g, 230)
  assert.ok(g.tanks.every((t) => t.food > 20 && t.water > base))
  assert.ok(g.careCost > 0 && g.money >= 0)
})

test('倍速と等速で集荷・配分結果が変わらない', () => {
  const g = start(),
    fast = start()
  for (const x of [g, fast]) {
    x.feeder = true
    x.auto = true
    x.debt = 24001000000
    x.charge = 100
    burst(x)
  }
  for (let j = 0; j < 601; j++) trade(g, 1)
  trade(fast, 601)
  assert.deepEqual(g, fast)
})
test('投稿の下書きには現在の戦績と指定した公開URLのみを使う', async () => {
  const { postText, publication } = await import('../src/share.ts')
  const g = start()
  g.shipped = 12345
  assert.ok(postText(g).includes('12,345'))
  assert.ok(postText(g).includes('#エビデータセンター'))
  assert.equal(publication, 'https://yukikunnova.github.io/datacenter-shrimp/')
})
test('読み込み時に巨大な区画指定や範囲外の値を弾く', () => {
  const g = start()
  for (const data of [
    { ...g, farms: 1e40 },
    { ...g, tanks: g.tanks.map((t) => ({ ...t, food: 250 })) },
    { ...g, speed: 10 },
    { ...g, racks: [...g.racks, g.racks[0]] },
  ]) {
    assert.equal(decode(JSON.stringify(data)), null)
  }
})

test('古いタブを閉じても別タブで建てた設備を上書きしない', async () => {
  const db = new Map<string, string>()
  const storage = {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, v: string) => db.set(k, v),
  }
  const { session } = await import('../src/save.ts')
  const a = session(storage),
    b = session(storage)
  buy(b.game, 'rack', 5)
  tick(b.game, 20)
  assert.equal(b.write(), 'saved')
  assert.equal(a.write(), 'conflict')
  tick(a.game, 5)
  assert.equal(a.write(), 'conflict')
  assert.equal(load(storage).game.racks.length, 6)
  assert.equal(load(storage).game.time, 20)
  assert.equal(b.write(), 'saved')
})
test('破損した集荷待ち件数や不正な設備数では起動しない', () => {
  const g = start()
  g.waiting[0] = 1e12
  assert.ok(!decode(JSON.stringify(g)))
  g.waiting[0] = 0
  g.farms = Number.MAX_SAFE_INTEGER
  assert.ok(!decode(JSON.stringify(g)))
})
test('日商は利用料と出荷額の合計で、経費、返済、報酬は含めない', () => {
  const g = start()
  g.auto = true
  g.feeder = true
  tick(g, 60)
  assert.equal(g.today, 0)
  assert.equal(g.record, g.fees + g.sales)
  const initial = g.record
  trade(g, 1)
  assert.equal(g.today, g.fees + g.sales - initial)
  assert.equal(g.record, initial)
})
test('挑戦リンクは記録額のみを共有し、数値以外や異常値を無視する', async () => {
  const { challenge, invite, postText, publication } = await import('../src/share.ts')
  const g = start()
  assert.equal(invite(g), publication)
  tick(g, 60)
  assert.equal(challenge(new URL(invite(g)).search), g.record)
  assert.equal(challenge('?record=900abc'), 0)
  assert.equal(challenge('?record=1e80'), 0)
  assert.equal(challenge('?record=-2'), 0)
  assert.ok(postText(g).includes('日商'))
})
test('集荷の前後で集めた種をトラックに表示する', async () => {
  const { cargo } = await import('../src/game.ts')
  const g = start()
  g.tanks[0].species = 1
  assert.equal(cargo(g), 1)
  g.waiting[4] = 2 * species[4].batchSize
  assert.equal(cargo(g), 4)
  tick(g, 8)
  assert.equal(cargo(g), g.receipts[0].id)
})
test('序盤でも金色の特別な出荷を見られる', () => {
  const g = start()
  care(g, 'feed')
  trade(g, 90)
  assert.ok(g.gold > 0)
})
test('連続建設の設定を保存し、初期状態は単発にする', () => {
  const g = start()
  assert.equal(g.continuous, false)
  g.continuous = true
  assert.equal(decode(JSON.stringify(g)).continuous, true)
})

// 通常の所持金で5ステップおきに投資し、資金の追加や時間の巻き戻しをしない。
test('新規ゲームから100種の出荷、完済、完済後の経営に到達できる', async () => {
  const { capacity, improveFilter } = await import('../src/game.ts')
  const g = start()
  g.feeder = true
  g.auto = true
  for (let i = 0; i < 1800; i++) {
    trade(g, 1)
    if (i % 5) continue
    if (g.charge === 100) burst(g)
    if (g.filter === 1 && g.money > 100000000) improveFilter(g)
    else if (summary(g).free < 10) {
      if (capacity(g, 'rack') === g.racks.length) expand(g, 'floor')
      else buy(g, 'rack', g.racks.length)
    } else {
      if (capacity(g, 'tank') === g.tanks.length) expand(g, 'farm')
      else buy(g, 'tank', g.tanks.length)
    }
    const breed = species
      .slice(0, unlocked(g))
      .find((s) => !g.book[s.id] && !g.tanks.some((t) => t.species === s.id))
    const dest = g.tanks.find((t) => g.book[t.species] && t.progress < 0.5)
    if (g.tanks.length > 4 && dest && breed) switchSpecies(g, dest.id, breed.id)
    if (quest(g).ready) claim(g)
    assert.ok(g.money >= 0)
  }
  assert.ok(g.book.every((n) => n > 0))
  assert.equal(g.debt, 0)
  assert.ok(g.stage >= 13)
  const before = g.shipped
  trade(g, 10)
  assert.ok(g.shipped > before)
  assert.deepEqual(decode(JSON.stringify(g)), g)
})
