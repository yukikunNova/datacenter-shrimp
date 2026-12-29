// ゲームで描いている同じ原画から、記事と図鑑向けの静止画を用意する。
import { browser, server, url } from '../tests/browser.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
if (!server) throw Error('ローカルの開発サーバーを使ってください')
try {
  const page = await browser.newPage()
  await page.goto(url)
  const files = await page.evaluate(async () => {
    const { World } = await import('/src/world.ts')
    const { start } = await import('/src/game.ts')
    const { creature } = await import('/src/creatures.ts')
    const { surface } = await import('/src/art.ts')
    const { robotSprite } = await import('/src/icons.ts')
    const g = start()
    g.floors = 2
    g.racks = Array.from({ length: 10 }, (_, id) => ({ id, level: (id % 3) + 1 }))
    g.tanks = [0, 5, 6, 14, 8, 17].map((species, id) => ({ ...g.tanks[0], species, id }))
    const frame = surface(612, 432)
    const world = new World(frame, g)
    world.floor = g.floors
    world.w = frame.width
    world.h = frame.height
    world.origin = { x: 302, y: 213 }
    world.resizePhoto()
    world.draw(3.6)
    const sprites = surface(320, 280)
    const c = sprites.getContext('2d')
    for (let i = 0; i < 100; i++) c.drawImage(creature(i), (i % 10) * 32, Math.floor(i / 10) * 28)
    return {
      'station.png': frame.toDataURL(),
      'atlas.png': sprites.toDataURL(),
      'robot.png': robotSprite().toDataURL(),
    }
  })
  await mkdir('public/field', { recursive: true })
  for (const [name, data] of Object.entries(files))
    await writeFile('public/field/' + name, Buffer.from(data.split(',')[1], 'base64'))
} finally {
  await browser.close()
  await server.close()
}
