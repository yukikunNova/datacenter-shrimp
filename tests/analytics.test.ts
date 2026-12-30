import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const root = 'https://yukikunnova.github.io'
const game = root + '/datacenter-shrimp/'
const track = () => import('../public/visit.js')

test('計測を読み込むのは公開した紹介ページ、ゲーム、ガイド6ページだけ', async () => {
  const { pageInfo } = await track()
  assert.equal(pageInfo(root + '/').section, 'home')
  assert.equal(pageInfo(game + 'index.html').page_location, game)
  assert.equal(pageInfo(game + '?trial=1').play_mode, 'trial')
  assert.equal(pageInfo(game).play_mode, 'normal')
  for (const part of ['index', 'atlas', 'privacy', 'automation', 'contracts', 'records']) {
    const page = pageInfo(game + 'guide/' + part + '.html?from=game')
    assert.equal(page.section, 'guide')
    assert.equal(page.page_location, game + 'guide/' + (part === 'index' ? '' : part + '.html'))
  }
  for (const url of [
    'http://localhost:5173/',
    root + '/chusen/',
    root + '/ads.txt',
    'http://yukikunnova.github.io/',
    game + 'guide/secret.html',
    'https://example.org/datacenter-shrimp/',
    'invalid',
  ]) {
    assert.equal(pageInfo(url), null)
  }
})
test('名前や挑戦記録、日商、任意のクエリを持ち込まず、流入元はサイト単位で残す', async () => {
  const { pageInfo } = await track()
  const page = pageInfo(
    game + '?record=4567123&v=2&name=private&utm_source=private#run=SECRET',
    'https://t.co/private?name=secret',
  )
  assert.equal(page.page_location, game)
  assert.equal(page.page_referrer, 'https://t.co/')
  assert.doesNotMatch(JSON.stringify(page), /private|SECRET|secret|4567123/)
  assert.equal(pageInfo(game + 'guide/', game + '?trial=1#run=secret').page_referrer, game)
  assert.equal(pageInfo(game, 'javascript:alert(1)').page_referrer, '')
  const x = pageInfo(game + '?utm_source=x&utm_medium=social&utm_campaign=shrimp_share')
  assert.equal(x.campaign_source, 'x')
  assert.equal(x.campaign_medium, 'social')
  assert.equal(x.campaign_name, 'shrimp_share')
})
test('計測値は許可した型だけ。完済タイム以外にセーブ・入力文字列・任意のイベントを含めない', async () => {
  const { gameEvent } = await track()
  assert.deepEqual(gameEvent('loan_repaid', 1590), { game_seconds: 1590 })
  for (const name of [
    'game_start',
    'tutorial_begin',
    'tutorial_complete',
    'tutorial_skip',
    'first_shipment',
    'care_automated',
    'day_two',
    'ranking_open',
    'x_share_click',
  ]) {
    assert.deepEqual(gameEvent(name, { name: 'PRIVATE', actions: ['secret'] }), {})
  }
  for (const key of ['nickname', '__proto__', 'constructor', 'save', 'login', 'custom'])
    assert.equal(gameEvent(key), null)
  for (const val of [-2, null, 1.5, NaN, '100']) assert.equal(gameEvent('loan_repaid', val), null)
})
test('紹介サイトの計測はゲームと同じモジュールだけを利用し、広告用のファイルはそのまま', () => {
  const html = readFileSync('adsense/index.html', 'utf8')
  assert.equal(html.match(/<script\b/g)?.length, 1)
  assert.match(html, /src="\/datacenter-shrimp\/visit\.js"/)
  assert.doesNotMatch(html, /adsbygoogle|googlesyndication|googletagmanager/)
})
test('Xのシェア専用リンクは日商とゲーム画面を保持し、共有先を集計できる', async () => {
  const { xInvite, invite, challenge } = await import('../src/share.ts')
  const { start } = await import('../src/game.ts')
  const g = start()
  g.record = 123345678
  const link = new URL(xInvite(g))
  assert.equal(link.searchParams.get('utm_source'), 'x')
  assert.equal(challenge(link.search), g.record)
  assert.equal(link.searchParams.get('utm_campaign'), 'shrimp_share')
  assert.ok(!invite(g).includes('utm_source'))
})
