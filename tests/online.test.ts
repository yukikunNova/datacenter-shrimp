import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearRun } from './winner.ts'
import { proofOf } from '../src/race.ts'

test('公開用データは名前と検算用の記録だけ。端末キーはゲームのセーブから分離', async () => {
  const { uploadData, readTable } = await import('../src/online.ts')
  const proof = proofOf(clearRun())
  const payload = uploadData('宇宙支店', 'a'.repeat(64), proof)
  assert.deepEqual(Object.keys(payload).sort(), ['name', 'proof', 'token'])
  assert.deepEqual(Object.keys(payload.proof).sort(), ['actions', 'rules', 'seconds'])
  assert.throws(() => uploadData('!!!', 'a'.repeat(64), proof))
  assert.throws(() => uploadData('海の駅', 'a'.repeat(64), { ...proof, seconds: 3 }))
  const row = {
    id: 'a'.repeat(64),
    name: '宇宙支店',
    seconds: proof.seconds,
    shipped: 100000,
    racks: 10,
    tanks: 5,
  }
  assert.equal(readTable({ rows: [row] })[0].rank, 1)
  assert.throws(() => readTable({ rows: [{ ...row, name: '<b>bad</b>' }] }))
  assert.throws(() => readTable({ rows: [{ ...row, seconds: -3 }] }))
})
