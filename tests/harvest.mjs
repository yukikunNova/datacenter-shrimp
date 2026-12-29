import { browser, server, url, out } from './browser.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const errors = []
const fixture = JSON.parse(readFileSync('tests/fixtures/save-v2.json', 'utf8'))
async function exercise(width, height, phone) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  let requests = 0,
    phase = 'initial'
  page.on('request', (r) => {
    if (r.url().includes('orbital-tide.mp3')) {
      requests++
      console.log(width, phase, requests, r.resourceType())
    }
  })
  // Observe the real signal just before the speaker. No context or source is mocked.
  await page.addInitScript(() => {
    const Native = window.AudioContext
    window.probe = { sources: [], contexts: [] }
    window.AudioContext = class extends Native {
      constructor(...args) {
        super(...args)
        window.probe.contexts.push(this)
      }
      createBufferSource() {
        const source = super.createBufferSource(),
          analyser = this.createAnalyser()
        const original = source.connect.bind(source)
        source.connect = (dest, ...args) => {
          if (dest instanceof GainNode) dest.connect(analyser)
          return original(dest, ...args)
        }
        window.probe.sources.push({ source, analyser })
        return source
      }
    }
  })
  const save = async () => page.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')))
  const act = async (label) => {
    const b = page.getByRole('button', { name: label, exact: true })
    if (phone) await b.tap()
    else await b.click()
  }
  const shot = async (suffix) => {
    await page.waitForTimeout(180)
    await page.screenshot({ path: out + '/harvest-' + width + '-' + suffix + '.png' })
  }
  const volume = async () =>
    page.evaluate(() => {
      const { analyser, source } = window.probe.sources.at(-1)
      const a = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(a)
      return {
        peak: Math.max(...a.map(Math.abs)),
        duration: source.buffer.duration,
        loop: source.loop,
        sources: window.probe.sources.length,
        context: source.context.state,
      }
    })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await shot('start')
  assert.equal(requests, 0)
  await act('一時停止')
  await act('設定')
  await page.waitForFunction(() => window.probe.sources.some((b) => b.source.buffer && b.source.loop))
  await shot('sound')
  const audible = await volume()
  console.log('BGM', width, audible)
  assert.ok(audible.peak > 0.0001 && audible.loop && Math.abs(audible.duration - 100) < 0.1)
  assert.equal(audible.sources, 1)
  const slider = page.getByRole('slider', { name: 'BGM音量' })
  await slider.focus()
  await page.keyboard.press('Home')
  await page.waitForTimeout(400)
  assert.ok((await volume()).peak < 0.0001)
  await page.keyboard.press('End')
  await page.waitForTimeout(250)
  assert.equal((await save()).audio.musicVolume, 100)
  assert.ok((await volume()).peak > 0.001)
  await act('BGMをオフ')
  await page.waitForTimeout(350)
  assert.ok((await volume()).peak < 0.0001)
  await act('効果音をオフ')
  assert.equal((await save()).audio.effects, false)
  await act('閉じる')
  await page.reload()
  await act('設定')
  assert.equal(requests, 1)
  await act('BGMをオン')
  await page.waitForFunction(() => window.probe.sources.some((b) => b.source.buffer && b.source.loop))
  await act('閉じる')
  await act('すべての音を消す')
  assert.equal((await save()).sound, false)
  await act('すべての音を出す')
  await page.waitForTimeout(220)
  assert.equal((await volume()).sources, 1)
  assert.equal(requests, 2)
  await act('飼育')
  await act('水槽 1')
  const tank = await page.locator('dialog').innerText()
  for (const str of ['5万匹', '148円', '296円 × 5万匹', '1,480万円']) assert.ok(tank.includes(str), tank)
  await shot('tank')
  await act('閉じる')
  await act('5倍速')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ebi-dc-v1')).shipped >= 50000)
  await act('一時停止')
  await act('経営')
  const stats = await page.locator('dialog').innerText()
  assert.match(stats, /296円 × 5万匹/)
  await page.locator('.receipt-items').scrollIntoViewIfNeeded()
  await shot('receipt')
  await act('閉じる')
  phase = 'transition'
  await page.goto('about:blank')
  phase = 'legacy'
  const init = await page.addInitScript((g) => localStorage.setItem('ebi-dc-v1', JSON.stringify(g)), fixture)
  await page.goto(url)
  await init.dispose()
  await act('出荷明細を見る')
  await shot('legacy')
  const converted = await save()
  assert.equal(converted.version, 3)
  assert.equal(converted.money, fixture.money)
  assert.equal(converted.order.count, fixture.order.count * 50000)
  assert.equal(converted.sound, false)
  assert.equal(requests, 2)
  console.log(width, '一括出荷、旧セーブ、消音と再開を確認')
  await page.close()
}
async function retry() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  let calls = 0
  await page.route('**/orbital-tide.mp3', (route) => (++calls === 1 ? route.abort() : route.continue()))
  await page.goto(url)
  await page.getByRole('button', { name: '設定', exact: true }).click()
  await page.getByText('BGM読込失敗', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'BGMを再読み込み', exact: true }).click()
  await page.getByText('再生中', { exact: true }).waitFor()
  assert.equal(calls, 2)
  await page.close()
  console.log('音源の取得失敗からBGMを再開')
}
try {
  await retry()
  await exercise(1366, 768, false)
  await exercise(390, 844, true)
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
  await server?.close()
}
