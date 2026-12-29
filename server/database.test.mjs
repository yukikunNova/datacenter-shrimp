import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import postgres from 'postgres'
import { simulate } from '../tests/pacing.ts'
import { clearRun } from '../tests/winner.ts'
import { proofOf } from '../src/race.ts'
import { makeHandler } from './handler.mjs'

test('テスト専用の空のDBで、申告時刻の検算・重複排除・自己ベスト・取下げを確認', async () => {
  const dbName = process.env.SHRIMP_TEST_HOST
  assert.ok(dbName?.startsWith('/private/tmp/'))
  const sql = postgres({ host: dbName, database: 'postgres', user: 'shrimp_test', max: 2 })
  const api = makeHandler(sql)
  const call = async (payload, origin = 'https://yukikunnova.github.io') => {
    const req = new Request('https://test.invalid/', {
      method: payload ? 'POST' : 'GET',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: payload ? JSON.stringify(payload) : null,
    })
    const res = await api(req)
    return { status: res.status, body: await res.json() }
  }
  try {
    const count = await sql`select count(*)::int n from pg_tables where schemaname='shrimp'`
    assert.equal(count[0].n, 0)
    await sql.unsafe(readFileSync('schema.sql', 'utf8'))
    const a = proofOf(simulate('market')),
      b = proofOf(clearRun(true))
    assert.ok(a.actions.some(([, key]) => key === 'study:starter'))
    assert.ok(a.seconds > 60 && a.seconds % 3 === 0)
    const token = randomBytes(32).toString('hex')
    const first = { name: '水星のエビ', proof: a, token }
    assert.deepEqual((await call()).body.rows, [])
    assert.equal((await call(first, 'https://wrong.invalid')).status, 403)
    assert.equal((await call({ ...first, name: '<bad>' })).status, 400)
    assert.equal((await call({ ...first, proof: { ...a, seconds: 1 } })).status, 422)
    assert.equal((await call({ ...first, proof: { ...a, seconds: a.seconds - 1 } })).status, 422)
    assert.equal((await call(first)).status, 200)
    assert.equal((await call(first)).status, 200)
    assert.equal((await call({ ...first, proof: b })).status, 200)
    assert.equal((await call({ ...first, token: randomBytes(32).toString('hex') })).status, 409)
    const list = (await call()).body.rows
    assert.equal(list.length, 1)
    assert.equal(list[0].seconds, Math.min(a.seconds, b.seconds))
    assert.deepEqual(Object.keys(list[0]).sort(), ['id', 'name', 'racks', 'seconds', 'shipped', 'tanks'])
    assert.equal((await call({ token, remove: true })).status, 200)
    assert.deepEqual((await call()).body.rows, [])
  } finally {
    await sql.end({ timeout: 2 })
  }
})
