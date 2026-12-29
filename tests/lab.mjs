import { browser, server, url, out } from './browser.mjs'
import { start, tick } from '../src/game.ts'
import { command } from '../src/race.ts'
import assert from 'node:assert/strict'
const errors = []
async function run(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(6000)
  const click = async (label) => {
    const btn = page.getByRole('button', { name: label, exact: true })
    if (mobile) await btn.tap()
    else await btn.click()
  }
  const shot = async (name) => {
    await page.waitForTimeout(150)
    await page.screenshot({ path: out + '/lab-' + (mobile ? 'phone-' : 'pc-') + name + '.png' })
  }
  page.on('pageerror', (e) => errors.push(e.message))
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')))
  const g = start()
  for (const k of ['buy:rack:5', 'buy:tank:3', 'feed', 'clean']) command(g, k)
  tick(g, 8)
  command(g, 'settle:keep')
  g.paused = true
  const fixture = await page.addInitScript((g) => localStorage.setItem('ebi-dc-v1', JSON.stringify(g)), g)
  await page.goto(url)
  await fixture.dispose()
  await page.evaluate(() => document.fonts.ready)
  await shot('intro')
  await click('自動化ラボ')
  await shot('available')
  await click('給餌とろ過を自動化')
  const first = await save()
  assert.equal(first.lab.feed, 1)
  assert.equal(first.lab.clean, 1)
  assert.equal(first.money, g.money)
  await shot('on')
  await click('閉じる')
  await page.reload()
  await click('5倍速')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ebi-dc-v1')).lab.fed > 0, undefined, {
    timeout: 14000,
  })
  await shot('robot')
  await page.locator('#settlement').waitFor({ timeout: 17000 })
  await click('決算・次の契約')
  await click('養殖優先で営業開始')
  await click('一時停止')
  assert.match(await page.locator('#remaining').innerText(), /^2:5|^3:00/)
  await shot('day2')
  await click('飼育')
  await shot('care')
  await page.locator('dialog [data-action="lab"]').click()
  await shot('later')
  assert.ok((await save()).lab.fed > 0)
  await click('閉じる')
  await click('図鑑')
  await click('本日の買取2倍')
  await shot('bonus')
  const entries = page.locator('.entry')
  assert.ok((await entries.count()) >= 2)
  await entries.last().click()
  await click('3基まとめて入れ替え　›')
  await shot('confirm')
  const a = await save()
  await click('1基ずつ選ぶ')
  assert.deepEqual((await save()).tanks, a.tanks)
  await click('3基まとめて入れ替え　›')
  await click('この3基で育てる')
  const b = await save()
  assert.equal(b.tanks.filter((t, i) => t.species !== a.tanks[i].species).length, 3)
  assert.equal(b.actions.length, a.actions.length + 3)
  await page.close()
  console.log(mobile ? 'スマホ' : 'PC', '4ptで全自動化、保存、翌日の時計を確認')
}
try {
  await run(true)
  await run(false)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
