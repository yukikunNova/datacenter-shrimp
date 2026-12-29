import { trade } from './trade.ts'
import assert from 'node:assert/strict'
import { start, buy, tick, capacity, expand } from '../src/game.ts'
import { browser, server, url, out } from './browser.mjs'
const errors = []
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
page.setDefaultTimeout(4000)
page.on('pageerror', (e) => errors.push(e.message))
const shot = async (id) => {
  await page.waitForTimeout(200)
  await page.screenshot({ path: out + '/' + id + '.png' })
}
const tap = async (text) => page.getByRole('button', { name: text, exact: true }).click()
const press = async (s) => page.locator('dialog').getByRole('button', { name: s }).first().click()
const state = async () => page.evaluate(() => JSON.parse(localStorage.getItem('ebi-dc-v1')))
const reset = async (g) => {
  await page.goto('about:blank')
  const fixture = await page.context().addInitScript((g) => {
    if (location.protocol.startsWith('http')) localStorage.setItem('ebi-dc-v1', JSON.stringify(g))
  }, g)
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await fixture.dispose()
}
try {
  const g = start()
  g.money = 2e11
  g.paused = true
  trade(g, 250, 'cloud')
  await reset(g)
  await page.locator('.brand').click()
  await shot('story')
  await tap('閉じる')
  await tap('飼育')
  await shot('care')
  await press(/一括給餌/)
  assert.ok((await state()).tanks.every((t) => t.food === 100))
  await tap('飼育')
  await press(/一括ろ過/)
  assert.ok((await state()).tanks.every((t) => t.water === 100))
  await tap('飼育')
  await press(/自動給餌/)
  await press(/循環ろ過 Lv/)
  assert.ok((await state()).feeder)
  assert.equal((await state()).filter, 2)
  await press('水槽 1')
  await shot('tank')
  await press(/生き物を変更/)
  await press(/流星エビ/)
  await shot('switch')
  await press(/この水槽で育てる/)
  assert.equal((await state()).tanks[0].species, 5)
  await tap('中央に戻す')
  await tap('増築')
  await shot('expand')
  await press(/フロアを追加/)
  await shot('floor')
  await tap('おまかせ建設')
  assert.ok((await state()).racks.some((r) => r.id >= 6))
  await shot('floor-built')
  await tap('下の階')
  await tap('増築')
  await press(/養殖場を拡張/)
  await shot('farm')
  await tap('おまかせ建設')
  await tap('中央に戻す')
  await tap('上の階')
  for (let i = 0; i < 4; i++) {
    await shot('angle-' + i)
    await tap('視点を回転')
  }
  await tap('経営')
  await press(/返済する/)
  await press(/完済する/)
  assert.equal((await state()).debt, 0)
  await shot('paid')
  await tap('閉じる')
  await tap('設定')
  const downloading = page.waitForEvent('download')
  await press(/書き出す/)
  const download = await downloading
  await tap('閉じる')
  await tap('設定')
  await press('最初からやり直す')
  await press('初期化する')
  assert.equal((await state()).debt, 30000000000)
  await tap('設定')
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles(await download.path())
  await page.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal((await state()).debt, 0)
  await tap('設定')
  await press(/連続建設/)
  await tap('閉じる')
  await tap('水槽')
  await tap('おまかせ建設')
  await tap('おまかせ建設')
  await tap('建設をやめる')
  assert.equal((await state()).tanks.length, 6)
  await tap('シェア')
  const link = await page.getByRole('link', { name: /に投稿/ }).getAttribute('href')
  const record = (await state()).record
  assert.ok(record > 0)
  assert.ok(new URL(link).searchParams.get('url').includes('?record=' + record))
  await shot('record')
  await tap('閉じる')
  console.log('飼育、図鑑、増築、返済、セーブの往復を確認')
  for (const size of [
    [320, 568],
    [360, 640],
    [375, 667],
    [768, 1024],
    [1024, 768],
    [844, 390],
    [667, 375],
    [1280, 600],
    [1536, 864],
  ]) {
    const [width, height] = size
    await page.setViewportSize({ width, height })
    await shot('size-' + size.join('-'))
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  const late = start()
  late.money = 5e13
  late.paused = true
  late.filter = 3
  late.feeder = true
  trade(late, 35000)
  for (let i = 0; i < 20; i++) {
    expand(late, 'floor')
    expand(late, 'farm')
  }
  for (const kind of ['tank', 'rack'])
    for (let i = 0; i < capacity(late, kind); i++) buy(late, kind, i, i % 100)
  await reset(late)
  await tap('縮小')
  await tap('縮小')
  await shot('large')
  await tap('増築')
  await press(/養殖場を拡張/)
  await shot('distant')
  await tap('おまかせ建設')
  const last = (await state()).tanks.at(-1)
  assert.ok(last.id >= 86)
  await page.mouse.click(682, 376)
  await shot('distant-select')
  assert.ok((await page.locator('dialog').innerText()).includes('水槽 ' + (last.id + 1)))
  await tap('閉じる')
  await tap('中央に戻す')
  await tap('増築')
  await press(/フロアを追加/)
  await tap('おまかせ建設')
  assert.ok((await state()).racks.at(-1).id >= 126)
  await shot('skyscraper')
  await page.locator('#boost').click()
  await tap('5倍速')
  await page.waitForTimeout(500)
  await shot('festival')
  assert.deepEqual(errors, [])
  console.log('大規模施設でのカメラと選択を確認')
} finally {
  console.log(errors)
  console.time('close')
  await browser.close()
  console.timeLog('close', 'browser')
  await server?.close()
  console.timeEnd('close')
}
