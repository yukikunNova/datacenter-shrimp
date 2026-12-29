import assert from 'node:assert/strict'
import { browser, server, url, out } from '../tests/browser.mjs'
import { clearRun } from '../tests/winner.ts'
import { makeHandler } from './handler.mjs'
import postgres from 'postgres'
import { readFileSync } from 'node:fs'
const host = process.env.SHRIMP_TEST_HOST
assert.ok(host.startsWith('/private/tmp/'))
const sql = postgres({ host, database: 'postgres', user: 'shrimp_test' })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const tap = (label) => page.getByRole('button', { name: label, exact: true }).tap()
const issues = []
page.setDefaultTimeout(5500)
page.on('pageerror', (e) => issues.push(e.message))
try {
  await sql.unsafe(readFileSync('server/schema.sql', 'utf8'))
  const handler = makeHandler(sql)
  const origin = new URL(url).origin
  let writes = 0
  // 本番データや外部サーバーに触れず、実際のブラウザから API とテスト専用DBを通す。
  await page.route('https://score.invalid/**', async (route) => {
    const req = route.request()
    const original = new Request(req.url(), {
      method: req.method(),
      headers: { 'Content-Type': 'application/json', Origin: 'https://yukikunnova.github.io' },
      body: req.postData(),
    })
    if (req.method() === 'POST') writes++
    const response = await handler(original)
    await route.fulfill({
      status: response.status,
      headers: { ...Object.fromEntries(response.headers), 'access-control-allow-origin': origin },
      body: await response.text(),
    })
  })
  const g = clearRun()
  g.paused = true
  await page.addInitScript((state) => localStorage.setItem('ebi-dc-v1', JSON.stringify(state)), g)
  await page.goto(url)
  await tap('ランキング')
  await tap('みんなのランキングを見る')
  await page.getByText('まだ投稿はありません。最初の完済を目指そう！').waitFor()
  assert.equal(writes, 0)
  await page.getByLabel('表示名').fill('月面の社長')
  await tap('この記録を公開する')
  await page.getByText('完済記録を公開しました').waitFor()
  assert.equal(writes, 1)
  await page.getByText('月面の社長').first().waitFor()
  await page.screenshot({ path: out + '/online.png' })
  await tap('公開した記録を取り下げる')
  await tap('取り下げる')
  await page.getByText('公開記録を取り下げました').waitFor()
  assert.equal(writes, 2)
  const result = await sql`select count(*)::int as n from shrimp.finishes`
  assert.equal(result[0].n, 0)
  assert.deepEqual(issues, [])
  console.log('ローカルDBとテスト用ホストで、閲覧・明示的な投稿・取り下げを確認')
} finally {
  console.log(issues)
  await sql.end({ timeout: 1 })
  await page.close()
  await browser.close()
  await server.close()
}
