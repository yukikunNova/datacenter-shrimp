// ローカルビルドの本番用ドメイン判定を保ち、外部通信をすべてテスト内で遮断する。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { clearRun } from './winner.ts'
const out = process.env.OUTPUT_DIR || 'output/playwright/visits'
await mkdir(out, { recursive: true })
const browser = await chromium.launch(existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' })
const home = 'https://yukikunnova.github.io/'
const game = home + 'datacenter-shrimp/'
const privacy = game + 'guide/privacy.html'
const blocked = []
const errors = []
let requests = 0
async function context(broken = false) {
  const ctx = await browser.newContext({
    serviceWorkers: 'block',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  ctx.setDefaultTimeout(6000)
  ctx.on('page', (page) => page.on('pageerror', (err) => errors.push(err.message)))
  await ctx.route('**/*', (r) => {
    const u = new URL(r.request().url())
    if (u.hostname === 'www.googletagmanager.com' && u.pathname === '/gtag/js') {
      requests++
      return broken
        ? r.abort()
        : r.fulfill({ contentType: 'text/javascript', body: '/* 試験用タグ。送信なし。 */' })
    }
    if (u.href === home) return r.fulfill({ path: resolve('adsense/index.html') })
    if (!u.href.startsWith(game)) {
      blocked.push(u.origin)
      return r.abort()
    }
    const key = u.pathname.slice('/datacenter-shrimp/'.length)
    const file = resolve('dist', key + (u.pathname.endsWith('/') ? 'index.html' : ''))
    if (!file.startsWith(resolve('dist') + '/') || !existsSync(file))
      return r.fulfill({ status: 404, body: 'missing' })
    if (key === 'visit.js') {
      const source = readFileSync(file, 'utf8').replace(/const ID\s*=\s*'[^']*'/, "const ID = 'G-TEST123456'")
      return r.fulfill({ contentType: 'text/javascript', body: source })
    }
    return r.fulfill({ path: file })
  })
  return ctx
}
const tap = (p, name) => p.getByRole('button', { name, exact: true }).tap()
const events = (p) => p.evaluate(() => Array.from(window.dataLayer || [], (item) => Array.from(item)))
const names = async (p) => (await events(p)).filter((e) => e[0] === 'event').map((e) => e[1])
const shot = (p, name) => p.screenshot({ path: out + '/' + name + '.png' })
const same = (a, b) => assert.deepEqual(a, b)
async function run() {
  const ctx = await context()
  const p = await ctx.newPage()
  await p.goto(game + '?record=12345678&name=PRIVATE#run=SECRET')
  await p.getByRole('button', { name: '許可しない', exact: true }).waitFor()
  same(requests, 0)
  same(await events(p), [])
  await p.goto(game)
  await p.getByRole('button', { name: '許可しない', exact: true }).waitFor()
  for (const [width, height] of [
    [320, 480],
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 920],
    [540, 640],
    [640, 360],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(120)
    await shot(p, 'prompt-' + width + '-' + height)
    const problems = await p.evaluate(() => {
      const choice = document.getElementById('dc-choice').getBoundingClientRect()
      const failures = Array.from(document.querySelectorAll('#hud button'))
        .filter((b) => b.offsetWidth && b.getBoundingClientRect().bottom > choice.top + 1)
        .map((b) => b.getAttribute('aria-label') || b.textContent.slice(0, 20))
      if (document.documentElement.scrollWidth > innerWidth) failures.push('overflow')
      return failures
    })
    assert.deepEqual(problems, [], width + ' x ' + height)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await tap(p, '許可しない')
  await p.goto(game + '?record=12345678&name=PRIVATE#run=SECRET')
  await p.reload()
  same(await p.locator('#dc-choice:visible').count(), 0)
  same(requests, 0)
  await tap(p, '設定')
  const popup = p.waitForEvent('popup')
  await p.getByRole('link', { name: /アクセス解析の設定/ }).tap()
  const policy = await popup
  await tap(policy, '許可する')
  await p.waitForFunction(() => window.dataLayer?.length > 0)
  await p.waitForFunction(() => document.querySelector('script[src*="googletagmanager"]'))
  same(await names(p), ['page_view'])
  const start = await events(p)
  assert.doesNotMatch(JSON.stringify(start), /PRIVATE|SECRET|12345678/)
  const idx = start.findIndex((e) => e[0] === 'set' && e[1]?.send_page_view === false)
  assert.ok(idx >= 0 && idx < start.findIndex((e) => e[0] === 'js'))
  const cfg = start.find((e) => e[0] === 'config')[2]
  assert.equal(start[idx][1].cookie_prefix, 'dcs')
  assert.equal(start[idx][1].page_location, game)
  assert.equal(cfg.send_page_view, false)
  assert.equal(cfg.allow_google_signals, false)
  assert.equal(cfg.allow_ad_personalization_signals, false)
  assert.equal(cfg.page_location, game)
  assert.equal(start.find((e) => e[1] === 'default')[2].analytics_storage, 'denied')
  assert.equal(start.find((e) => e[1] === 'update')[2].ad_storage, 'denied')
  await tap(p, '閉じる')
  await ctx.addCookies([
    { name: 'dcs_ga', value: 'test', url: home },
    { name: 'dcs_ga_TEST123456', value: 'test', url: home },
    { name: 'dcs_ga_OTHER', value: 'unrelated', url: home },
    { name: 'other_cookie', value: 'kept', url: home },
  ])
  await tap(policy, '許可しない')
  await p.waitForFunction(() => window['ga-disable-G-TEST123456'] === true)
  const cookies = await ctx.cookies()
  assert.ok(cookies.some((c) => c.name === 'other_cookie'))
  assert.ok(!cookies.some((c) => ['dcs_ga', 'dcs_ga_TEST123456'].includes(c.name)))
  assert.ok(cookies.some((c) => c.name === 'dcs_ga_OTHER'))
  await tap(p, 'ランキング')
  same(await names(p), ['page_view'])
  await tap(p, '閉じる')
  await policy.close()
  await p.goto(home)
  await shot(p, 'home-no')
  const prior = requests
  await p.reload()
  same(requests, prior)
  await ctx.close()
  const fresh = await context()
  const play = await fresh.newPage()
  await play.goto(home)
  await shot(play, 'landing')
  await tap(play, '許可する')
  same(await names(play), ['page_view'])
  await play.getByRole('link', { name: 'ゲームを開く', exact: true }).tap()
  await play.locator('#guide').waitFor()
  await tap(play, '一時停止')
  for (const label of ['サーバーを選ぶ', 'おまかせ建設', '水槽を選ぶ', 'おまかせ建設', '飼育を開く'])
    await tap(play, label)
  await play.locator('dialog [data-action="feed"]').tap()
  await play.locator('dialog [data-action="clean"]').tap()
  await tap(play, '集荷まで早送り')
  await tap(play, '出荷明細を見る')
  await tap(play, '1億円を返済')
  await tap(play, '自動化ラボ')
  await tap(play, '給餌とろ過を自動化')
  await tap(play, '閉じる')
  same(await names(play), [
    'page_view',
    'game_start',
    'tutorial_begin',
    'first_shipment',
    'tutorial_complete',
    'care_automated',
  ])
  await play.reload()
  await tap(play, 'ランキング')
  await tap(play, '閉じる')
  same(await names(play), ['page_view', 'ranking_open'])
  await tap(play, 'シェア')
  await play
    .locator('a[data-share-x]')
    .evaluate((a) => a.addEventListener('click', (e) => e.preventDefault(), { once: true }))
  await play.locator('a[data-share-x]').tap()
  same((await names(play)).filter((n) => n === 'x_share_click').length, 1)
  assert.doesNotMatch(JSON.stringify(await events(play)), /twitter.com|intent\/tweet/)
  await tap(play, '閉じる')
  await play.goto(game + 'guide/atlas.html')
  same(await names(play), ['page_view'])
  await play.getByRole('searchbox').fill('PRIVATE_ATLAS')
  assert.doesNotMatch(JSON.stringify(await events(play)), /PRIVATE_ATLAS/)
  const g = clearRun(),
    [, last] = g.actions.pop()
  g.debt = Number(last.split(':')[1])
  g.money += g.debt
  g.clearedAt = null
  g.paused = true
  const init = await play.addInitScript(
    (g) => localStorage.setItem('speedrun-ebi-dc-v1', JSON.stringify(g)),
    g,
  )
  await play.goto(game + '?trial=1')
  await init.dispose()
  await play.locator('.debt').tap()
  await play.locator('dialog [data-action^="pay:"]').last().tap()
  await play.locator('#raceName').fill('SECRET_NAME')
  await tap(play, '閉じる')
  await tap(play, 'ランキング')
  same(await names(play), ['page_view', 'loan_repaid', 'ranking_open'])
  const finalEvents = await events(play)
  const payout = finalEvents.find((e) => e[1] === 'loan_repaid')
  assert.equal(payout[2].play_mode, 'trial')
  assert.ok(payout[2].game_seconds > 0)
  assert.doesNotMatch(JSON.stringify(finalEvents), /SECRET_NAME|ebi-rank|actions|token/)
  await play.goto(game + '?utm_source=x&utm_medium=social&utm_campaign=shrimp_share')
  const source = (await events(play)).find((e) => e[0] === 'config')[2]
  assert.equal(source.campaign_source, 'x')
  assert.equal(source.page_location, game)
  await tap(play, '5倍速')
  await play.getByRole('button', { name: '決算・次の契約', exact: true }).waitFor({ timeout: 18000 })
  await tap(play, '決算・次の契約')
  await tap(play, '養殖優先で営業開始')
  assert.equal((await names(play)).filter((n) => n === 'day_two').length, 1)
  await fresh.close()
  const offline = await context(true)
  const o = await offline.newPage()
  await o.goto(game)
  await tap(o, '許可する')
  await tap(o, 'サーバーを選ぶ')
  await tap(o, 'おまかせ建設')
  assert.equal(await o.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')).racks.length), 6)
  await offline.close()
  // 保存上限などで拒否の書き込みが失敗しても古い許可を残さない。
  const limited = await context()
  const a = await limited.newPage()
  await a.goto(home)
  await tap(a, '許可する')
  const b = await limited.newPage()
  await b.addInitScript(() => {
    const setter = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'dcs.analytics.v1') throw new DOMException('full', 'QuotaExceededError')
      return setter.call(this, key, value)
    }
  })
  await b.goto(privacy)
  await tap(b, '許可しない')
  assert.equal(await b.evaluate(() => localStorage.getItem('dcs.analytics.v1')), null)
  await b.getByText(/保存できません/).waitFor()
  await a.waitForFunction(() => window['ga-disable-G-TEST123456'] === true)
  const beforeReload = requests
  await b.reload()
  await a.reload()
  same(requests, beforeReload)
  same(await events(b), [])
  await tap(b, '許可する')
  same(requests, beforeReload)
  await limited.close()
  same(blocked, [])
  same(errors, [])
  console.log('同意前・拒否・別タブでの撤回、画面遷移、プレイ、完済、入力除外、タグ通信断を確認')
}
try {
  await run()
} finally {
  console.log({ errors, blocked })
  await browser.close()
}
