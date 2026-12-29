// SNS のリンクプレビューとアイコンを、ゲームと同じ原画・フォントから生成する。
import { browser, server, url } from './browser.mjs'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  const result = await page.evaluate(async () => {
    const { World } = await import('/src/world.ts')
    const { start } = await import('/src/game.ts')
    const { creature } = await import('/src/creatures.ts')
    const { surface } = await import('/src/art.ts')
    const g = start()
    const map = surface(872, 458)
    const photo = new World(map, g)
    photo.w = map.width
    photo.h = map.height
    photo.origin = { x: 598, y: 246 }
    photo.resizePhoto()
    photo.draw(2.8)
    const canvas = surface(1200, 630)
    const c = canvas.getContext('2d')
    c.imageSmoothingEnabled = false
    c.drawImage(map, 0, 0, 1200, 630)
    const shade = c.createLinearGradient(0, 0, 600, 0)
    shade.addColorStop(0, '#050719e5')
    shade.addColorStop(0.64, '#07091ac4')
    shade.addColorStop(1, '#08091a00')
    c.fillStyle = shade
    c.fillRect(0, 0, 620, 630)
    const text = (str, x, y, size, col, stroke = 0, shadow = '#363059') => {
      c.font = 'bold ' + size + 'px "Space Mono", DotGothic16, sans-serif'
      c.lineWidth = stroke
      c.lineJoin = 'round'
      for (let k = 1; k >= 0; k--) {
        c.fillStyle = c.strokeStyle = k ? shadow : col
        if (stroke) c.strokeText(str, x, y + k * 4)
        c.fillText(str, x, y + k * 4)
      }
    }
    c.drawImage(creature(0), 43, 72, 78, 68)
    text('エビデータセンター', 128, 112, 33, '#ffffff', 1)
    text('S H R I M P   D A T A   C E N T E R', 130, 137, 13, '#adbcff')
    text('借金', 50, 289, 66, '#fff6ea', 1)
    text('300', 188, 289, 82, '#ffd363', 1, '#843846')
    text('億円。', 338, 289, 56, '#fff6ea', 0)
    text('エビ', 47, 389, 82, '#ff8063', 1.5, '#973249')
    text('で返す。', 217, 389, 71, '#ffffff', 1)
    text('排熱でエビ5万匹を育てる', 56, 485, 29, '#b4d9ff')
    text('宇宙の養殖シミュレーション', 56, 528, 29, '#b4d9ff')
    const icon = surface(180, 180)
    const ic = icon.getContext('2d')
    ic.fillStyle = '#141630'
    ic.fillRect(0, 0, 180, 180)
    ic.imageSmoothingEnabled = false
    ic.drawImage(creature(0), 10, 17, 160, 140)
    return { preview: canvas.toDataURL(), shrimp: icon.toDataURL() }
  })
  for (const [name, png] of Object.entries(result)) {
    const bytes = Buffer.from(png.split(',')[1], 'base64')
    assert.equal(bytes.readUInt32BE(16), name === 'preview' ? 1200 : 180)
    await writeFile('public/' + name + '.png', bytes)
  }
} finally {
  await browser.close()
  await server?.close()
}
