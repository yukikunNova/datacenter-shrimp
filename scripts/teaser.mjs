import { browser, server, url } from '../tests/browser.mjs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } })
  await page.goto(url)
  await page.evaluate(async () => {
    await document.fonts.ready
    const { World } = await import('/src/world.ts')
    const { start, tick, buy, expand, burst, summary } = await import('/src/game.ts')
    const { species } = await import('/src/species.ts')
    const { surface, Art } = await import('/src/art.ts')
    const { creature } = await import('/src/creatures.ts')
    const { background, flicker } = await import('/src/sky.ts')
    const { worker, computer, baseTile, pipes } = await import('/src/dock.ts')
    const { rack, tank } = await import('/src/buildings.ts')
    const g = start(),
      out = surface(1080, 1080),
      c = out.getContext('2d')
    c.imageSmoothingEnabled = false
    const map = surface(680, 680),
      world = new World(map, g)
    world.w = map.width
    world.h = map.height
    world.origin = { x: 340, y: 370 }
    world.resizePhoto()
    const bg = background(540, 540),
      cut = surface(540, 540),
      a = new Art(cut)
    const color = {
      white: '#f3f5ff',
      gold: '#ffde65',
      red: '#ff8566',
      blue: '#66efff',
      green: '#65ffbe',
      lilac: '#c0a1ff',
    }
    function text(txt, x, y, size, col = 'white', align = 'center') {
      c.font = 'bold ' + size + 'px "Space Mono",DotGothic16, sans-serif'
      c.textAlign = align
      c.lineJoin = 'round'
      c.lineWidth = Math.min(12, size / 7)
      c.strokeStyle = '#060720'
      c.strokeText(txt, x, y + 4)
      c.fillStyle = color[col] || col
      c.fillText(txt, x, y)
    }
    const clamp = (x) => Math.min(1, Math.max(0, x))
    function title(top, bottom, accent = 'gold', progress = 1) {
      const y = Math.round(22 * Math.pow(1 - clamp(progress * 4), 2))
      text(top, 540, 112 + y, 62, 'white')
      text(bottom, 540, 222 + y, 90, accent)
    }
    function footer(txt, col = 'white') {
      c.fillStyle = '#0d1127ee'
      c.fillRect(0, 936, 1080, 144)
      c.fillStyle = '#393c66'
      c.fillRect(0, 936, 1080, 4)
      c.drawImage(creature(0), 56, 965, 90, 79)
      text('エビデータセンター', 158, 1024, 38, 'white', 'left')
      text(txt, 1020, 1024, 35, col, 'right')
    }
    function display(factor, x = 340, y = 363) {
      const w = 1080 / factor
      c.drawImage(map, x - w / 2, y - w / 2, w, w, 0, 0, 1080, 1080)
    }

    const size = 1080
    window.render = (t) => {
      const time = t + 1
      c.clearRect(0, 0, size, size)
      if (t < 2.7) {
        Object.assign(g, start())
        tick(g, Math.floor(t * 2))
        world.floor = 1
        world.origin = { x: 340, y: 372 }
        world.draw(time, (2 * t) % 1)
        display(1.95 + 0.045 * t, 340, 340)
        title('借金300億円。', 'エビで返す。', 'red')
        footer('宇宙の養殖経営ゲーム', 'blue')
      } else if (t < 5.6) {
        const s = t - 2.7
        a.image(bg, 0, 0)
        flicker(a, t)
        const scene = surface(270, 170),
          b = new Art(scene)
        for (let i = 0; i < 3; i++) {
          baseTile(b, 81 + i * 54, 76 + i * 24, i)
          b.box(81 + i * 54, 84 + i * 24, 27, 27, 8, ['#383c58', '#272c42', '#111630'])
        }
        computer(b, 55, 62, t)
        worker(b, 47, 82, t, true)
        b.box(90, 80, 15, 13, 46, ['#8c9aca', '#444f7c', '#2e3452'])
        for (let k = 0; k < 5; k++) {
          b.line(69, 41 + 6 * k, 87, 49 + 6 * k, '#19162a', 3)
          b.rect(85, 49 + k * 6, 2, 2, '#70ffde')
        }
        b.oval(103, 53, 9, 13, '#13152b')
        for (let k = 0; k < 6; k++) {
          const angle = k * 1.047 + t * 8
          b.line(102, 52, 102 + Math.cos(angle) * 6, 52 + Math.sin(angle) * 9, '#8978ff', 2)
        }
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 23; j++) {
            const f = (j + s * 14) % 23,
              u = 116 + f * 2
            b.rect(
              u,
              48 + i * 6 + Math.sin(f * 0.45 + t * 6) * 2 + f * 0.35,
              2,
              1,
              i % 2 ? '#ff6044' : '#ffcb50',
            )
          }
        b.glow(136, 65, 35, '#fa5d20', 0.69)
        tank(b, 191, 118, g.tanks[0], time, 1, false)
        a.c.drawImage(scene, 21, 142, 498, 314)
        c.drawImage(cut, 0, 0, 1080, 1080)
        title('パソコンの排熱で', 'エビが育った。', 'gold', s)
        footer('すべては1匹から', 'gold')
      } else if (t < 8.8) {
        const s = t - 5.6
        Object.assign(g, start())
        g.money = 10000000000
        if (s > 0.25) buy(g, 'rack', 5)
        if (s > 0.6) expand(g, 'floor')
        for (let i = 0; i < 6; i++) if (s > 0.88 + i * 0.29) buy(g, 'rack', 6 + i)
        if (s > 2.18) buy(g, 'tank', 3)
        if (s > 2.56) buy(g, 'tank', 4)
        if (s > 2.92) buy(g, 'tank', 5)
        world.floor = g.floors
        world.origin = { x: 340, y: 382 }
        world.events = g.racks
          .filter((r) => r.id >= 5)
          .map((r) => ({
            kind: 'rack',
            type: 'build',
            id: r.id,
            start: 6.6 + (r.id === 5 ? 0.25 : 0.88 + (r.id - 6) * 0.29),
          }))
        world.draw(time)
        display(1.99 - clamp(s * 1.31) * 0.4, 340, 351)
        title('もっと育てたくて', 'サーバー棟を増築！', 'lilac', s)
        footer('排熱 ' + summary(g).heat + ' kW', 'gold')
      } else if (t < 12.5) {
        const s = t - 8.8
        Object.assign(g, start())
        const seconds = 5.75 + s * 1.5
        tick(g, Math.floor(seconds))
        world.floor = 1
        world.origin = { x: 340, y: 370 }
        world.events = g.tanks.map((tank) => ({
          kind: 'tank',
          type: s < 0.88 ? 'feed' : 'clean',
          id: tank.id,
          start: s < 0.88 ? 9.8 : 10.68,
        }))
        world.draw(time, seconds % 1)
        display(2.76 - 0.2 * s, 396, 331)
        if (s < 1.48) title('餌をあげて', '水をろ過。', 'blue', s)
        else {
          title('エビ5万匹を', 'トラックで出荷！', 'green', s - 1.48)
          text('+ 1,480万円', 805, 383 - 25 * (s - 1.48), 62, 'gold')
        }
        footer('1匹296円 × 5万匹', 'green')
      } else if (t < 15.5) {
        const s = t - 12.5
        a.image(bg, 0, 0)
        flicker(a, t)
        const list = [
          0, 2, 7, 24, 45, 6, 19, 38, 5, 12, 22, 33, 41, 32, 72, 66, 59, 31, 18, 17, 49, 51, 75, 47,
        ]
        for (let j = 0; j < list.length; j++) {
          const id = list[j],
            u = 67 + (j % 6) * 81 + Math.sin(t * 1.5 + j) * 4,
            v = 167 + Math.floor(j / 6) * 80 + Math.cos(t * 2 + j) * 4
          const z = clamp((s - 0.022 * j) * 6)
          a.glow(u, v, 35, species[id].color, 0.23)
          a.c.drawImage(
            creature(id),
            Math.round(u - 32 * z),
            Math.round(v - 28 * z),
            Math.round(64 * z),
            Math.round(56 * z),
          )
        }
        c.drawImage(cut, 0, 0, size, size)
        title('実在種も、空想種も。', 'ぜんぶで100種！', 'lilac', s)
        footer('図鑑を埋めよう', 'lilac')
      } else {
        const s = t - 15.5
        Object.assign(g, start())
        g.money = 1e12
        g.filter = 3
        g.feeder = true
        tick(g, 55)
        expand(g, 'floor')
        expand(g, 'farm')
        for (let i = 5; i < 12; i++) buy(g, 'rack', i)
        for (let i = 3; i < 10; i++) buy(g, 'tank', i, [0, 1, 2, 6, 5, 7, 42, 26, 12, 39][i])
        burst(g)
        world.floor = 2
        world.origin = { x: 286, y: 372 }
        world.festivalAt = 16.5
        world.rainbow = true
        world.events = []
        world.draw(time, 4 + s * 0.75)
        display(1.59 + 0.009 * s, 340, 340)
        title('300億円の借金、', '何分で返せる？', 'gold', s)
        footer('スマホ・PCで遊べます', 'green')
      }
      const stage = [2.7, 5.6, 8.8, 12.5, 15.5]
      for (const point of stage)
        if (Math.abs(point - t) < 0.14) {
          const p = (t - point + 0.14) / 0.28
          c.fillStyle = '#7866ca'
          c.fillRect(Math.floor(p * 1540) - 462, 0, 455, 1080)
          c.fillStyle = '#a598fe'
          c.fillRect(Math.floor(p * 1540) - 120, 0, 72, 1080)
        }
      return out.toDataURL('image/png').split(',')[1]
    }
  })
  const sample = !!process.env.SAMPLE
  const encoder = sample
    ? null
    : spawn(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-vcodec',
          'png',
          '-framerate',
          '30',
          '-i',
          'pipe:0',
          '-vcodec',
          'libx264',
          '-preset',
          'medium',
          '-crf',
          '16',
          '-pix_fmt',
          'yuv420p',
          '-an',
          '-movflags',
          '+faststart',
          'output/shrimp-x.mp4',
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      )
  for (const frame of sample
    ? [30, 120, 245, 286, 328, 425, 516]
    : Array.from({ length: 570 }, (_, i) => i)) {
    const b64 = await page.evaluate((n) => window.render(n / 30), frame)
    const blob = Buffer.from(b64, 'base64')
    if (sample) await writeFile('output/playwright/test' + frame + '.png', blob)
    else if (!encoder.stdin.write(blob)) await once(encoder.stdin, 'drain')
    if (frame % 90 === 0) console.log(frame, 'frames')
  }
  if (encoder) {
    encoder.stdin.end()
    const [code] = await once(encoder, 'exit')
    if (code) throw Error('video failed')
    const mix = spawn(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-i',
        'output/shrimp-x.mp4',
        '-ss',
        '8',
        '-i',
        'public/orbital-tide.mp3',
        '-map',
        '0:v',
        '-map',
        '1:a',
        '-t',
        '19',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-af',
        'afade=t=in:d=0.14,afade=t=out:st=17.7:d=1.3',
        '-movflags',
        '+faststart',
        'output/shrimp-x-bgm.mp4',
      ],
      { stdio: 'inherit' },
    )
    if ((await once(mix, 'exit'))[0]) throw Error('soundtrack failed')
  }
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
