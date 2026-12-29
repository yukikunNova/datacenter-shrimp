// 配信用の実装を隔離した出力先にビルドし、Googleへの通信をすべてローカルで遮断する。
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { build, preview } from 'vite'
import { browser, server, out } from './browser.mjs'
if (!server) throw Error('広告検証はローカル専用です')
const target = out + '/article-build'
const id = readFileSync('adsense/ads.txt', 'utf8').split(', ')[1]
const routes = [
  'index',
  'guide/index',
  'guide/privacy',
  'guide/atlas',
  'guide/automation',
  'guide/records',
  'guide/contracts',
]
const articles = routes.slice(4)
const root = '/datacenter-shrimp/'
let host
try {
  process.env.ADSENSE_CLIENT = 'ca-' + id
  process.env.ADSENSE_SLOT = '1234567890'
  for (const mode of ['off', 'verify', 'live']) {
    process.env.ADSENSE_MODE = mode
    await build({ logLevel: 'error', base: './', build: { outDir: target } })
    for (const name of routes) {
      const file = readFileSync(target + '/' + name + '.html', 'utf8')
      const live = mode === 'live' && articles.includes(name)
      assert.equal(file.includes('google-adsense-account'), mode !== 'off')
      assert.equal(file.includes('googlesyndication'), live)
      assert.equal(file.includes('data-ad-slot='), live)
      assert.equal(file.includes('class="advertisement"'), live)
    }
    console.log(mode, '7画面のタグを検査')
  }
  host = await preview({
    logLevel: 'error',
    base: root,
    build: { outDir: target },
    preview: { host: '127.0.0.1' },
  })
  const link = host.resolvedUrls.local[0]
  const ctx = await browser.newContext({ serviceWorkers: 'block' })
  let blocked = 0
  await ctx.route('**/*', (route) => {
    const req = new URL(route.request().url())
    if (req.origin === new URL(link).origin) return route.continue()
    if (req.hostname === 'pagead2.googlesyndication.com') {
      blocked++
      return route.fulfill({ contentType: 'text/javascript', body: '/* 広告配信なし */' })
    }
    return route.abort()
  })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(7000)
  for (const width of [320, 390, 500, 768, 800, 1366]) {
    await p.setViewportSize({ width, height: 800 })
    await p.goto(new URL('guide/contracts.html', link).href)
    await p.evaluate(() => document.fonts.ready)
    const unit = p.locator('ins.adsbygoogle')
    const queued = await p.evaluate(() => window.adsbygoogle?.length)
    assert.equal(queued, 1)
    assert.equal(await unit.count(), 1)
    const rect = await unit.boundingBox()
    assert.deepEqual([rect.width, rect.height], width < 500 ? [320, 50] : width < 800 ? [468, 60] : [728, 90])
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const after = p.getByRole('heading', { name: '14回出荷できそうなら' })
    const articlePosition = () => after.evaluate((h) => h.getBoundingClientRect().top + scrollY)
    const top = await articlePosition()
    await unit.evaluate((node) => {
      node.dataset.adStatus = 'filled'
      node.style.cssText += ';background:#303c5c;color:#cddff1;font:14px/1.5 sans-serif;align-content:center'
      node.textContent = 'バナーの表示テスト　' + node.offsetWidth + ' × ' + node.offsetHeight
    })
    assert.equal(await articlePosition(), top)
    await unit.evaluate((node) => node.scrollIntoView({ block: 'center' }))
    if ([390, 1366].includes(width)) await p.screenshot({ path: out + '/article-banner-' + width + '.png' })
    await unit.evaluate((node) => {
      node.dataset.adStatus = 'unfilled'
      node.textContent = ''
    })
    assert.equal(await articlePosition(), top)
  }
  assert.equal(blocked, 6)
  await p.goto(new URL('index.html', link).href)
  assert.equal(await p.locator('ins.adsbygoogle').count(), 0)
  assert.equal(blocked, 6)
  assert.deepEqual(errors, [])
  console.log('6幅、モックで1ページ1枠、本文のずれなし。広告サーバーへ接続せず検証')
  await ctx.close()
} finally {
  await browser.close()
  await server?.close()
  await host?.close()
}
