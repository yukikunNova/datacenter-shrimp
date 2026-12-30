import { test } from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'

const fixture = 'pub-1234567890123456'
const ready = { ADSENSE_MODE: 'live', ADSENSE_CLIENT: 'ca-' + fixture, ADSENSE_SLOT: '1234567890' }
const article = '/guide/contracts.html'
test('確認用の2ファイルは同じID。プロジェクトの配信ルートをドメイン直下と取り違えない', () => {
  assert.ok(existsSync('adsense/ads.txt'))
  const row = readFileSync('adsense/ads.txt', 'utf8').trim()
  assert.match(row, /^google\.com, pub-\d{16}, DIRECT, f08c47fec0942fa0$/)
  assert.equal(
    readFileSync('adsense/verification.html', 'utf8').trim(),
    '<meta name="google-adsense-account" content="ca-' + row.split(', ')[1] + '">',
  )
  assert.equal(existsSync('public/ads.txt'), false)
})
test('未設定では広告枠もタグも作らず、確認だけのビルドはメタタグだけ', async () => {
  const { placement } = await import('../scripts/placements.ts')
  assert.deepEqual(placement(article, {}, fixture), { head: '', unit: '' })
  const config = { ...ready, ADSENSE_MODE: 'verify' }
  for (const path of [article, '/index.html', '/guide/index.html']) {
    const r = placement(path, config, fixture)
    assert.match(r.head, /^<meta name="google-adsense-account" content="ca-pub-1234567890123456">$/)
    assert.equal(r.unit, '')
  }
})
test('審査後でも通常の広告は指定した記事に1枠だけ。ゲーム、初回ガイド、図鑑、プライバシーは対象外', async () => {
  const { placement } = await import('../scripts/placements.ts')
  for (const page of [article, '/guide/automation.html', '/guide/records.html']) {
    const ad = placement(page, ready, fixture)
    assert.equal(ad.head.match(/adsbygoogle\.js/g)?.length, 1)
    assert.equal(ad.unit.match(/data-ad-slot=/g)?.length, 1)
    assert.match(ad.unit, /data-ad-slot="1234567890"/)
    assert.match(ad.unit, /data-ad-client="ca-pub-1234567890123456"/)
    assert.match(ad.unit, />広告</)
    assert.equal(ad.unit.match(/\.push\(/g)?.length, 1)
  }
  for (const path of [
    '/',
    '/index.html',
    '/guide/index.html',
    '/guide/atlas.html',
    '/guide/privacy.html',
    '/other.html',
  ]) {
    const ad = placement(path, ready, fixture)
    assert.doesNotMatch(ad.head, /script/)
    assert.equal(ad.unit, '')
  }
})
test('パブリッシャー不一致、広告ユニットID不正、明示しないモードでの配信を防ぐ', async () => {
  const { placement } = await import('../scripts/placements.ts')
  for (const override of [
    { ADSENSE_MODE: 'wrong' },
    { ADSENSE_CLIENT: '' },
    { ADSENSE_CLIENT: 'ca-pub-2234567890123456' },
    { ADSENSE_SLOT: '"/><script>' },
    { ADSENSE_SLOT: '' },
  ]) {
    assert.throws(() => placement(article, { ...ready, ...override }, fixture))
  }
  const { ADSENSE_MODE, ...unconfirmed } = ready
  assert.deepEqual(placement(article, unconfirmed, fixture), { head: '', unit: '' })
})
test('公式ガイドはJavaScript無効でも読める。審査対象記事は広告位置が一つで、他の画面には挿入しない', () => {
  for (const page of ['index', 'contracts', 'automation', 'records', 'atlas', 'privacy']) {
    const path = 'guide/' + page + '.html'
    assert.ok(existsSync(path), path)
    const source = readFileSync(path, 'utf8')
    assert.equal(
      (source.match(/<!--article-unit-->/g) || []).length,
      ['contracts', 'automation', 'records'].includes(page) ? 1 : 0,
    )
    assert.match(source, /<h1[ >]/)
    assert.match(source, /<p>/)
    assert.doesNotMatch(source, /adsbygoogle|google-adsense-account/)
  }
})
test('図鑑とゲームは同じ100種類の飼育数と売価を使う', async () => {
  const { cards } = await import('../scripts/guide.ts')
  const { species, quantity } = await import('../src/species.ts')
  const { yen } = await import('../src/money.ts')
  const html = cards()
  assert.equal(html.match(/class="specimen"/g)?.length, 100)
  for (const s of species) {
    assert.ok(html.includes(s.name))
    assert.ok(html.includes(quantity(s.batchSize)))
    assert.ok(html.includes(yen(s.unitPrice * s.batchSize)))
  }
})

test('プレイ中は通常広告を扱わない。直接協賛は2日目かつガイド終了後の通常プレイだけ', async () => {
  const { sponsorPlacement } = await import('../src/sponsor.ts')
  const { start, tick, beginDay } = await import('../src/game.ts')
  const g = start()
  const show = (large = true, trial = false) => sponsorPlacement(g, large, trial)
  assert.equal(show(), 'none')
  tick(g, 60)
  g.guide.show = false
  assert.equal(show(), 'none')
  beginDay(g, 'farm')
  assert.equal(show(), 'rail')
  assert.equal(show(false), 'none')
  assert.equal(show(true, true), 'none')
  tick(g, 60)
  assert.equal(show(), 'settlement')
  assert.equal(show(false), 'settlement')
  assert.equal(show(false, true), 'none')
  g.guide.show = true
  assert.equal(show(), 'none')
})
test('直接協賛の画像はサイト内の静止画のみ。広告主とリンク、画像が未設定なら出さない', async () => {
  const { validSponsor } = await import('../src/sponsor.ts')
  const base = { name: 'テスト用', link: 'https://example.org/', image: 'sponsors/space.png' }
  assert.ok(validSponsor(base))
  for (const sample of [
    null,
    {},
    { ...base, name: '' },
    { ...base, image: '../other.png' },
    { ...base, image: 'https://example.org/spy.png' },
    { ...base, link: 'javascript:alert(0)' },
    { ...base, image: 'sponsors/test.svg' },
  ])
    assert.ok(!validSponsor(sample))
})
test('案内ページは所有確認用メタタグを維持し、広告配信タグを含めない', () => {
  assert.ok(existsSync('adsense/index.html'))
  const html = readFileSync('adsense/index.html', 'utf8')
  const meta = readFileSync('adsense/verification.html', 'utf8').trim()
  assert.ok(html.replaceAll(' />', '>').includes(meta))
  assert.equal(html.match(/google-adsense-account/g)?.length, 1)
  for (const path of ['', 'guide/', 'guide/contracts.html', 'guide/privacy.html', 'guide/atlas.html']) {
    assert.ok(html.includes('href="https://yukikunnova.github.io/datacenter-shrimp/' + path + '"'))
  }
  assert.doesNotMatch(html, /http-equiv="refresh"|adsbygoogle|googlesyndication/i)
  assert.deepEqual(html.match(/<script[^>]*>/gi), [
    '<script type="module" src="/datacenter-shrimp/visit.js">',
  ])
})
