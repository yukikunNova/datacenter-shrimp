import { browser, url, out, server } from './browser.mjs'
import assert from 'node:assert/strict'
const errors = []
const routes = ['', 'contracts.html', 'automation.html', 'records.html', 'atlas.html', 'privacy.html']
const page = await browser.newPage({ hasTouch: true })
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  if (r.url().startsWith('http') && new URL(r.url()).origin !== new URL(url).origin)
    errors.push('外部リクエスト ' + r.url().split('?')[0])
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url().split('?')[0])
})
const go = async (name) => {
  await page.goto(url + 'guide/' + name)
  await page.locator('h1').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('ins,.advertisement,script[src*="googlesyndication"]').count(), 0)
  assert.equal(await page.locator('[aria-current="page"]').count(), 1)
}
page.setDefaultTimeout(10000)
const shot = async (name) => page.screenshot({ path: out + '/manual-' + name + '.png' })
try {
  for (const path of routes) {
    await go(path)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [530, 520],
      [768, 1024],
      [1024, 768],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height })
      const data = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        missing: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.alt),
        active: document.querySelector('[aria-current]')?.innerText,
      }))
      if (data.overflow > 1 || data.missing.length) errors.push([path, width, data])
      if ([320, 390, 1440].includes(width)) await shot((path.split('.')[0] || 'home') + '-' + width)
    }
  }
  await go('atlas.html')
  const cards = page.locator('.specimen:visible')
  assert.equal(await cards.count(), 100)
  await page.getByRole('searchbox').fill('えび')
  const count = await cards.count()
  assert.ok(count > 3 && count < 100)
  await page.getByRole('combobox', { name: '種類', exact: true }).selectOption('dream')
  assert.ok((await cards.count()) < count)
  await page.getByRole('combobox', { name: '並べ替え' }).selectOption('value')
  const values = await cards.evaluateAll((nodes) => nodes.map((n) => +n.dataset.value))
  assert.deepEqual(
    values,
    values.slice().sort((a, b) => b - a),
  )
  await page.getByRole('searchbox').fill('ダイオウイカ')
  await page.locator('#empty').waitFor()
  await page.getByRole('button', { name: '条件をクリア' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.specimen:not([hidden])').length === 100)
  await page.getByRole('link', { name: 'プライバシーと広告' }).click()
  await page.locator('h1').getByText('プライバシーと広告').waitFor()
  assert.match(
    await page.locator('main').innerText(),
    /現在、このサイトではGoogle AdSenseの広告を配信していません/,
  )
  const basic = await browser.newPage({ javaScriptEnabled: false })
  await basic.goto(url + 'guide/atlas.html')
  assert.equal(await basic.locator('.specimen').count(), 100)
  await basic.goto(url)
  const fallback = basic.getByRole('link', { name: '宇宙養殖ガイド' })
  await fallback.waitFor()
  const pos = await fallback.boundingBox()
  assert.ok(pos && pos.y < 720, 'JavaScriptが無効のときにもガイドへ進める')
  await fallback.click()
  await basic.getByRole('heading', { name: /最初のトラック/ }).waitFor()
  await basic.close()
  assert.deepEqual(errors, [])
  console.log('6ページ×6幅の表示、100種の検索・絞り込み・並べ替え、JS無効、広告リクエストなしを確認')
} finally {
  console.log(errors)
  await browser.close()
  await server?.close()
}
