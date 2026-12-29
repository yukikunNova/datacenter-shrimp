// 時刻だけを Playwright で進める。資金・設備・セーブには一切書き込まない。
import assert from 'node:assert/strict'
import { browser, server, url, out } from './browser.mjs'
import { simulate } from './pacing.ts'
import { elapsed } from '../src/game.ts'
import { proofOf, verify } from '../src/race.ts'

async function journey(style) {
  const phone = style === 'regular'
  const game = simulate(style)
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    isMobile: phone,
    hasTouch: phone,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(7000)
  const at = new Date('2026-12-29T12:00:00Z')
  await page.clock.install({ time: at })
  await page.clock.pauseAt(new Date(+at + 5000))
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  const selector = (s) => page.locator(s).first()
  const byKey = (s) => selector('[data-action="' + s + '"]:visible')
  const press = async (s) => {
    const el = typeof s === 'string' ? byKey(s) : s
    if (phone) await el.tap()
    else await el.click()
  }
  const shot = (s) => page.screenshot({ path: out + '/journey-' + style + '-' + s + '.png' })
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')))
  const units = { tank: [0, 1, 2], rack: [0, 1, 2, 3, 4] }
  const list = game.actions
  let index = 0,
    clock = 0,
    count = 0
  const advance = async (t) => {
    const delta = elapsed(t) - elapsed(clock)
    if (delta <= 0) return
    if ((await read()).paused) await press('pause')
    for (let j = 0; j < delta; j++) await page.clock.fastForward(1000)
    if (!(await selector('#settlement').isVisible())) await press('pause')
    const saved = await read()
    assert.equal(saved.time, t)
    clock = t
  }
  try {
    await press('pause')
    await press('audio')
    assert.equal((await read()).time, 0)
    while (index < list.length) {
      const [t, key] = list[index]
      const [op, a, b] = key.split(':')
      await advance(t)
      if (op === 'buy') {
        if (!(await byKey('quick').isVisible())) await press(selector('.toolbar [data-action="' + a + '"]'))
        await press('quick')
        const state = await read()
        units[a][+b] = state[a + 's'].at(-1).id
      } else if (op === 'extend') {
        await press('expand')
        await press(key)
        if (list[index + 1]?.[1]?.split(':')[0] !== 'buy') await press('cancel')
      } else if (op === 'feed') {
        await press(selector('#guide .guide-next'))
        await press(key)
      } else if (op === 'settle') {
        await press('invoice')
        await press(key)
      } else if (op === 'study') {
        await press('lab')
        await press(key)
      } else if (op === 'plan') {
        await press(selector('#settlement'))
        await press(key)
        await press('pause')
        const day = t / 60 + 1
        if (day === 2 || day % 5 === 0) await shot('day-' + day)
        console.log(
          style,
          'DAY',
          day,
          '操作',
          index,
          '所持金',
          Math.floor((await read()).money / 1e6) / 100,
          '億',
        )
      } else if (op === 'accept' || op === 'collectOrder') {
        await press('orders')
        await press(key)
      } else if (op === 'pay') {
        await press('debt')
        await press(key)
      } else if (op === 'upgrade') {
        await press(selector('.toolbar [data-action="' + (a === 'tank' ? 'care' : 'heat') + '"]'))
        let id = units[a][+b]
        if (a === 'rack') {
          const btn = selector('dialog [data-action^="unit:rack:"]')
          const selected = +(await btn.getAttribute('data-action')).split(':')[2]
          const swap = units.rack.indexOf(selected)
          assert.notEqual(swap, -1)
          units.rack[swap] = id
          id = units.rack[+b] = selected
        }
        await press('unit:' + a + ':' + id)
        await press('upgrade:' + a + ':' + id)
      } else if (op === 'change') {
        await press('book')
        if (style === 'market') await press('filter:-1:market')
        await press('life:' + a + ':-1')
        const group = byKey('checkGroup:' + a)
        if (style === 'market' && (await group.isVisible())) {
          await press(group)
          await press('changeGroup:' + a)
          while (list[index + 1]?.[0] === t && list[index + 1][1].startsWith('change:' + a + ':')) index++
        } else {
          const id = units.tank[+b]
          await press('life:' + a + ':' + id)
          await press('change:' + a + ':' + id)
        }
      } else await press(key)
      const live = await read()
      assert.equal(live.actions.length, index + 1)
      if (op !== 'feed' && live.debt && (await selector('dialog[open]').isVisible())) await press('close')
      count++
      index++
    }
    const result = await read()
    assert.equal(result.debt, 0)
    assert.equal(result.clearedAt, game.clearedAt)
    assert.equal(result.shipped, game.shipped)
    assert.ok(verify(proofOf(result)))
    await page.getByText('完済おめでとう！', { exact: true }).waitFor()
    await shot('finish')
    await press(selector('dialog [data-action="share"]'))
    await selector('#photo canvas').screenshot({ path: out + '/journey-' + style + '-preview.png' })
    const file = page.waitForEvent('download')
    await press('download')
    await (await file).saveAs(out + '/journey-' + style + '-card.png')
    await press('close')
    await page.reload()
    await press('ranking')
    assert.equal((await read()).debt, 0)
    assert.equal(await page.locator('.podium > div').count(), 1)
    assert.deepEqual(errors, [])
    console.log(
      style,
      '画面から完済',
      result.clearedAt,
      '秒、',
      count,
      '手、ロボ稼働',
      result.lab.fed + result.lab.cleaned,
      '回、',
      result.shipped,
      '匹出荷',
    )
  } catch (e) {
    console.log('試験中の操作', style, index, list[index], 'エラー', errors)
    console.log((await page.locator('body').innerText()).slice(0, 700))
    await shot('error')
    throw e
  } finally {
    await page.close()
  }
}
try {
  for (const style of process.argv.slice(2).length ? process.argv.slice(2) : ['market', 'regular'])
    await journey(style)
} finally {
  await browser.close()
  await server?.close()
}
