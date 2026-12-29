import assert from 'node:assert/strict'
import { start } from '../src/game.ts'
import { browser, server, url, out } from './browser.mjs'
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: true })
const page = await context.newPage()
const errors = []
page.setDefaultTimeout(4500)
page.on('pageerror', (e) => errors.push(e.message))
const tap = (label) => page.getByRole('button', { name: label, exact: true }).tap()
try {
  const g = start()
  g.paused = true
  g.floors = 3
  g.money = 18000000000
  const init = await page.addInitScript((g) => localStorage.setItem('ebi-dc-v1', JSON.stringify(g)), g)
  await page.goto(url)
  await init.dispose()
  await page.evaluate(() => document.fonts.ready)
  await tap('上の階')
  await tap('サーバー')
  const sizes = [
    [320, 480],
    [320, 568],
    [360, 640],
    [375, 540],
    [375, 667],
    [390, 844],
    [430, 920],
    [600, 800],
    [668, 800],
    [720, 916],
    [768, 1024],
    [870, 974],
    [911, 768],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [568, 320],
    [640, 360],
    [667, 375],
    [844, 390],
    [915, 412],
    [1280, 560],
  ]
  for (const state of ['place', 'guide', 'orders']) {
    if (state === 'guide') await tap('建設をやめる')
    if (state === 'orders') {
      await tap('スキップ')
      await tap('5倍速')
      await page.waitForFunction(
        () => JSON.parse(localStorage.getItem('ebi-dc-v1'))?.shipped >= 200000,
        null,
        {
          timeout: 15000,
        },
      )
      await tap('一時停止')
    }
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(60)
      const issues = await page.evaluate(() => {
        const results = []
        const selectors = [
          '.brand',
          '.options',
          '.resources',
          '.camera',
          '.toolbar',
          '.mission',
          '#guide',
          '#order',
          '#floors',
          '.clock',
          '.boost',
          '#placing',
          '#storyLink',
          '#labButton',
        ]
        const rects = selectors.map((s) => document.querySelector(s).getBoundingClientRect())
        for (const [i, r] of rects.entries()) {
          if (!r.width || !r.height) continue
          if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || r.top < -0.5)
            results.push(selectors[i] + ' overflow')
          for (let j = 0; j < i; j++) {
            const p = rects[j]
            if (
              p.width &&
              p.height &&
              p.x < r.right - 1 &&
              p.right - 1 > r.x &&
              p.y < r.bottom - 1 &&
              p.bottom - 1 > r.y
            )
              results.push(selectors[i] + ' overlaps ' + selectors[j])
          }
        }
        const lab = document.querySelector('#labButton')
        if (!lab.hidden) {
          const box = lab.getBoundingClientRect()
          if (
            box.width < 40 ||
            box.height < 34 ||
            !lab.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          )
            results.push('ラボをタップできない')
        }
        if (!document.querySelector('#heat').innerText.includes('/')) results.push('heat unit')
        for (const id of [
          '.resources',
          '#guide',
          '#order',
          '#placing',
          '.toolbar',
          '.mission',
          '.guide-head',
        ]) {
          const el = document.querySelector(id)
          if (el && el.offsetWidth && el.scrollWidth > el.clientWidth + 3)
            results.push(id + ' horizontal overflow')
        }
        return results
      })
      if (issues.length || [375, 320, 640].includes(width))
        await page.screenshot({ path: out + '/qa-' + state + '-' + width + '-' + height + '.png' })
      if (issues.length) errors.push([state, width, height, issues])
    }
  }
  for (const [width, height] of [
    [320, 480],
    [375, 667],
    [640, 360],
    [1280, 560],
  ]) {
    await page.setViewportSize({ width, height })
    await tap('自動化ラボ')
    await page.locator('[data-action="study:starter"]').waitFor()
    await tap('閉じる')
  }
  console.log('layout problems', errors)
  const second = await page.context().newPage()
  await second.goto(url)
  await second.getByRole('button', { name: 'サーバー', exact: true }).click()
  await second.getByRole('button', { name: 'おまかせ建設', exact: true }).click()
  await page.getByText('別のタブで更新されました').waitFor()
  await page.keyboard.press('Escape')
  await page.getByText('別のタブで更新されました').waitFor()
  await tap('最新のセーブで開き直す')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ebi-dc-v1')).racks.length === 6)
  console.log('同じセーブを2タブで開き、古いタブからの上書きを防止')
  console.log(sizes.length * 3, 'layouts', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
