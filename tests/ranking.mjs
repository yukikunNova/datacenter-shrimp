import { browser, server, url, out } from './browser.mjs'
import { clearRun } from './winner.ts'
import { proofOf } from '../src/race.ts'
import assert from 'node:assert/strict'
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
page.setDefaultTimeout(6500)
const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
const shot = async (label) => {
  await page.waitForTimeout(230)
  await page.screenshot({ path: out + '/ranking-' + label + '.png' })
}
const problems = []
page.on('pageerror', (e) => problems.push(e.message))
try {
  const g = clearRun()
  const proof = proofOf(g)
  const amount = Number(proof.actions.at(-1)[1].split(':')[1])
  // 完済の一手前から実画面で最後の支払いをする。
  g.money += amount
  g.debt = amount
  g.clearedAt = null
  g.actions.pop()
  g.paused = true
  const init = await page.addInitScript((g) => {
    localStorage.setItem('ebi-dc-v1', JSON.stringify(g))
  }, g)
  await page.goto(url)
  await init.dispose()
  await tap('ランキング')
  await page.getByText('完済タイムランキング', { exact: true }).waitFor()
  await shot('before')
  await tap('閉じる')
  await page.locator('.debt').tap()
  await page.locator('dialog button[data-action^="pay:"]').last().tap()
  await page.getByText('完済おめでとう！', { exact: true }).waitFor()
  await shot('finish')
  await page.getByLabel('表示名').fill('海のエビ')
  await tap('挑戦リンクを作成')
  const input = page.getByLabel('挑戦リンク', { exact: true })
  await input.waitFor()
  const link = await input.inputValue()
  assert.ok(link.includes('#run='))
  await shot('share')
  const guest = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  guest.setDefaultTimeout(6000)
  await guest.goto(url + new URL(link).hash)
  await guest.getByRole('button', { name: 'フレンドに追加' }).click()
  await guest.getByText('海のエビ', { exact: true }).first().waitFor()
  await guest.screenshot({ path: out + '/ranking-guest.png' })
  await guest.close()
  await tap('閉じる')
  await page.reload()
  await tap('ランキング')
  await page.getByText('海のエビ', { exact: true }).first().waitFor()
  await tap('タイムアタックへ')
  await page.waitForURL(/trial=1/)
  await page.locator('#world').waitFor()
  await tap('ランキング')
  await tap('通常の経営に戻る')
  await page.waitForURL(url)
  await page.locator('#world').waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')).debt), 0)
  assert.deepEqual(problems, [])
  console.log('完済時刻と1回限りの自動登録、別ブラウザへの挑戦リンク、独立セーブ確認')
} finally {
  console.log(problems)
  await page.close()
  await browser.close()
  await server?.close()
}
