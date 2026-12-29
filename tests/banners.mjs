import assert from 'node:assert/strict'
import { browser, server, url, out } from './browser.mjs'
import { start, tick, beginDay } from '../src/game.ts'
const errors = []
const sponsorLoads = new WeakMap()
const camera = { width: 1920, height: 900 }
const mobile = { width: 390, height: 844 }
const example = { name: 'テスト用バナー', link: 'https://example.org/', image: 'sponsors/demo.png' }
const origin = new URL(url).origin
function watch(page) {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== origin) errors.push(r.url().split('?')[0])
  })
  page.setDefaultTimeout(8000)
}
async function visit(g, trial = false, fake = false, phone = false) {
  const p = await browser.newPage({ viewport: phone ? mobile : camera, isMobile: phone, hasTouch: phone })
  watch(p)
  const slot = trial ? 'speedrun-ebi-dc-v1' : 'ebi-dc-v1'
  const init = await p.addInitScript(([slot, g]) => localStorage.setItem(slot, JSON.stringify(g)), [slot, g])
  if (fake) {
    assert.ok(server)
    await p.route('**/src/sponsor-config.json*', (r) =>
      r.fulfill({ contentType: 'text/javascript', body: 'export default ' + JSON.stringify(example) }),
    )
    await p.route('**/sponsors/demo.png', async (r) => {
      sponsorLoads.set(p, (sponsorLoads.get(p) ?? 0) + 1)
      if (fake === 'failure') return r.abort()
      const image = Buffer.from(
        await p.evaluate(() => {
          const c = document.createElement('canvas')
          c.width = 600
          c.height = 200
          const ctx = c.getContext('2d')
          ctx.fillStyle = '#282e53'
          ctx.fillRect(0, 0, 600, 200)
          ctx.fillStyle = '#bcdce8'
          ctx.textAlign = 'center'
          ctx.font = 'bold 33px sans-serif'
          ctx.fillText('協賛イメージ・表示テスト', 300, 100)
          ctx.font = '22px monospace'
          ctx.fillText('600 × 200', 300, 147)
          return c.toDataURL().split(',')[1]
        }),
        'base64',
      )
      await r.fulfill({ contentType: 'image/png', body: image })
    })
  }
  await p.goto(url + (trial ? '?trial=1' : ''))
  await init.dispose()
  await p.evaluate(() => document.fonts.ready)
  await p.locator('#world').waitFor()
  return p
}
const shot = (page, title) => page.screenshot({ path: out + '/banner-' + title + '.png' })
const tap = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function plain() {
  const g = start()
  g.guide.show = false
  g.paused = true
  tick(g, 60)
  const dayOne = await visit(g)
  await tap(dayOne, '決算・次の契約')
  assert.equal(await dayOne.locator('.partner,.reading').count(), 0)
  await dayOne.close()
  beginDay(g, 'farm')
  tick(g, 60)
  const p = await visit(g, false, false, true)
  const state = () => p.evaluate(() => localStorage.getItem('ebi-dc-v1'))
  await tap(p, '決算・次の契約')
  const before = await state()
  const link = p.getByRole('link', { name: /経営ガイド/ })
  await link.scrollIntoViewIfNeeded()
  await shot(p, 'no-ad')
  assert.equal(await p.locator('.partner,ins,#settlementEnd:not(:empty)').count(), 0)
  const opened = p.waitForEvent('popup')
  await link.tap()
  const article = await opened
  watch(article)
  await article.getByRole('heading', { level: 1 }).waitFor()
  assert.ok(article.url().endsWith('guide/automation.html?from=game'))
  assert.equal(await article.evaluate(() => window.opener), null)
  assert.equal(await article.locator('.advertisement').count(), 0)
  const back = article.getByRole('button', { name: 'ゲームに戻る' }).first()
  const closing = article.waitForEvent('close')
  await back.click()
  await closing
  assert.equal(await state(), before)
  await tap(p, '養殖優先で営業開始')
  const next = JSON.parse(await state())
  assert.equal(next.day.plan, 'farm')
  assert.equal(next.day.closed, false)
  assert.equal(next.time, g.time)
  await tap(p, '設定')
  assert.ok(await p.getByRole('link', { name: /プライバシーと広告/ }).isVisible())
  await p.close()
  console.log('既定の表示、決算からガイド、復帰、翌日の契約を確認')
}
async function sponsor() {
  const g = start()
  g.guide.show = false
  g.paused = true
  const initial = await visit(g, false, true)
  assert.equal(sponsorLoads.get(initial) ?? 0, 0, '初日には協賛画像を読み込まない')
  await initial.close()
  tick(g, 60)
  beginDay(g, 'farm')
  const p = await visit(g, false, true)
  await p.locator('body.has-partner>.partner').waitFor()
  const left = await p.locator('.partner').boundingBox()
  const map = await p.locator('#world').boundingBox()
  assert.equal(left.x, map.width)
  assert.equal(await p.locator('.partner a').getAttribute('rel'), 'sponsored nofollow noopener noreferrer')
  await shot(p, 'rail')
  for (const [width, height] of [
    [1680, 900],
    [1760, 940],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await p.setViewportSize({ width, height })
    const ok = await p.evaluate(() => {
      const get = (s) => document.querySelector(s).getBoundingClientRect()
      const x = get('#world').right,
        spot = get('.partner')
      const areas = ['.brand', '.resources', '.options'].map(get)
      return (
        x === spot.left &&
        areas.every((a, i) => a.right <= x && a.left >= 0 && (!i || areas[i - 1].right <= a.left))
      )
    })
    if (!ok) await shot(p, 'rail-error-' + width)
    assert.ok(ok, 'PCの上部と広告の重なり ' + width)
  }
  await tap(p, 'シェア')
  assert.equal(await p.locator('.partner:visible').count(), 0)
  await tap(p, '閉じる')
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.locator('.partner').waitFor({ state: 'hidden' })
  assert.equal((await p.locator('#world').boundingBox()).width, 1280)
  await p.close()
  for (const [trial, show, loading] of [
    [true, false, true],
    [false, true, true],
    [false, false, 'failure'],
  ]) {
    const other = await visit({ ...g, guide: { ...g.guide, show } }, trial, loading)
    if (trial || show) assert.equal(sponsorLoads.get(other) ?? 0, 0)
    assert.equal(await other.locator('.partner').count(), 0)
    assert.equal((await other.locator('#world').boundingBox()).width, camera.width)
    await other.close()
  }
  const touch = await visit(g, false, true, true)
  assert.equal(await touch.locator('.partner').count(), 0)
  assert.equal(sponsorLoads.get(touch) ?? 0, 0)
  await touch.close()
  tick(g, 60)
  for (const phone of [true, false]) {
    const day = await visit(g, false, true, phone)
    assert.equal(sponsorLoads.get(day) ?? 0, 0)
    await tap(day, '決算・次の契約')
    const ad = day.locator('#settlementEnd .partner')
    await ad.waitFor()
    assert.equal(sponsorLoads.get(day), 1)
    await ad.scrollIntoViewIfNeeded()
    const box = await ad.boundingBox()
    const action = await day.locator('dialog [data-action="plan:rush"]').boundingBox()
    assert.ok(box.y >= action.y + action.height + 70)
    assert.equal(await day.locator('.partner').count(), 1)
    await shot(day, phone ? 'phone' : 'pc')
    await tap(day, 'クラウド優先で営業開始')
    await day.locator('#settlementEnd .partner').waitFor({ state: 'detached' })
    assert.equal(await day.locator('.partner:visible').count(), phone ? 0 : 1)
    await day.close()
  }
  console.log('試験用の直接協賛で、PC横枠、2日目の決算、スマホ、画像エラー、タイムアタックを確認')
}
try {
  await plain()
  if (server) await sponsor()
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
  await server?.close()
}
