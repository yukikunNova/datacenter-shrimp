import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, tick, DEBT } from '../src/game.ts'
import { decode } from '../src/save.ts'

test('ルール通りの経営を再計算し、完済の初回時刻のみを受理する', async () => {
  const race = await import('../src/race.ts')
  const { clearRun } = await import('./winner.ts')
  const g = clearRun()
  assert.equal(g.debt, 0)
  assert.ok(g.clearedAt > 0)
  const proof = race.proofOf(g)
  const verified = race.verify(proof)
  assert.equal(verified.seconds, g.clearedAt)
  assert.equal(verified.shipped, g.shipped)
  assert.equal(race.verify({ ...proof, seconds: g.clearedAt - 1 }), null)
  assert.equal(race.verify({ ...proof, seconds: g.clearedAt + 1 }), null)
  assert.equal(race.verify({ ...proof, actions: [[0, 'pay:' + DEBT]] }), null)
  assert.equal(race.verify({ ...proof, actions: proof.actions.slice(2) }), null)
  assert.deepEqual(decode(JSON.stringify(g)), g)
  tick(g, 6)
  assert.equal(race.verify(race.proofOf(g)).seconds, verified.seconds)
})
test('旧データ・タイムの捏造・未完済・無効な操作は登録しない', async () => {
  const { verify, proofOf, command } = await import('../src/race.ts')
  const g = start()
  assert.equal(proofOf(g), null)
  assert.equal(command(g, 'pay:-1'), false)
  assert.equal(command(g, 'buy:rack:5'), true)
  assert.equal(command(g, 'buy:rack:5'), false)
  assert.equal(command(g, 'buy:other:3'), false)
  assert.equal(command(g, 'plan:cloud'), false)
  assert.deepEqual(g.actions, [[0, 'buy:rack:5']])
  g.debt = 0
  g.clearedAt = 8
  assert.equal(verify(proofOf(g)), null)
  g.actions = null
  assert.equal(proofOf(g), null)
  assert.equal(verify({ seconds: 99999999999, actions: [] }), null)
})
test('毎秒の自動返済の完済も確認し、順位が重複しない', async () => {
  const race = await import('../src/race.ts')
  const { clearRun } = await import('./winner.ts')
  const g = clearRun(true)
  const proof = race.proofOf(g)
  const verified = race.verify(proof)
  assert.ok(verified)
  const row = { ...verified, id: 'a', name: 'テスト' }
  const sameTime = { ...row, id: 'b' }
  const list = race.ranked([row, { ...row, id: 'c', seconds: row.seconds + 1 }, sameTime, row])
  assert.deepEqual(
    list.map((r) => r.rank),
    [1, 1, 3],
  )
  assert.equal(list.at(-1).id, 'c')
})
test('完済の共有リンクには操作と名前のみ。受信側で再計算して順位をつける', async () => {
  const race = await import('../src/race.ts')
  const { shareRace, readRace, addScore, loadScores } = await import('../src/records.ts')
  const { clearRun } = await import('./winner.ts')
  const g = clearRun()
  const proof = race.proofOf(g)
  const url = await shareRace(proof, '一番星')
  assert.ok(url.startsWith('https://yukikunnova.github.io/datacenter-shrimp/#run='))
  assert.ok(url.length < 2300)
  const guest = await readRace(new URL(url).hash)
  assert.equal(guest.name, '一番星')
  assert.equal(guest.seconds, g.clearedAt)
  assert.equal(await readRace('#run=XXXX'), null)
  assert.equal(await readRace('#run=' + 'a'.repeat(120000)), null)
  const db = new Map()
  const store = { getItem: (k) => db.get(k) ?? null, setItem: (k, v) => db.set(k, v) }
  assert.ok(addScore(store, proof, '一番星', false))
  assert.ok(addScore(store, proof, '一番星', false))
  assert.equal(loadScores(store).length, 1)
  assert.ok(!addScore(store, { ...proof, seconds: 2 }, '他', true))
  assert.ok(!addScore(store, proof, '<script>', true))
  assert.equal(loadScores(store)[0].name, '一番星')
})
test('画面上で選べない返済額は検算で拒否する', async () => {
  const { command, proofOf, verify } = await import('../src/race.ts')
  const { clearRun } = await import('./winner.ts')
  const proof = proofOf(clearRun())
  assert.equal(verify({ ...proof, actions: [[0, 'pay:1'], ...proof.actions] }), null)
  assert.equal(command(start(), 'pay:1'), false)
  assert.ok(command(start(), 'pay:100000000'))
  assert.ok(command(start(), 'pay:120000000'))
})
