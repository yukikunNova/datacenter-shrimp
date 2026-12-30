import { duration } from './race.ts'
import { center, project, STEP } from './projection.ts'
import { yen, MAN, compactYen } from './money.ts'
import { dayNumber, type Game } from './game.ts'
import { species, quantity } from './species.ts'
import { surface } from './art.ts'
import { creature } from './creatures.ts'
import { World } from './world.ts'
import { number } from './hud.ts'

export const publication = 'https://yukikunnova.github.io/datacenter-shrimp/'
export function invite(g: Game) {
  return publication + (g.record ? '?record=' + g.record + '&v=2' : '')
}
export function xInvite(g: Game) {
  const url = new URL(invite(g))
  url.searchParams.set('utm_source', 'x')
  url.searchParams.set('utm_medium', 'social')
  url.searchParams.set('utm_campaign', 'shrimp_share')
  return url.href
}
export function challenge(search: string) {
  const value = new URLSearchParams(search).get('record') || ''
  const amount = Number(value) * (new URLSearchParams(search).get('v') === '2' ? 1 : MAN)
  return /^\d+$/.test(value) && Number.isSafeInteger(amount) ? amount : 0
}
export const rival = typeof location === 'undefined' ? 0 : challenge(location.search)
export function postText(g: Game) {
  if (!g.debt && g.clearedAt) {
    return `パソコンの排熱で始めたエビ養殖。借金300億円を${duration(g.clearedAt)}で完済しました！\n🦐 累計${quantity(g.shipped)}出荷・最高日商${yen(g.record)}\n何分で返せた？ 記念写真をリプで見せて！\n#エビデータセンター`
  }
  if (g.record) {
    const who = g.debt
      ? 'PCの排熱でエビを育てていたら、宇宙にデータセンターが建った。'
      : '借金300億円、エビとサーバーで完済！'
    const victory = g.record > rival && rival > 0 ? '記録を超えた！ ' : ''
    return `${who}\n🦐 ${victory}最高日商 ${yen(g.record)}・累計${quantity(g.shipped)}\nこの記録を超えたら養殖場の写真をリプで見せて！\n#エビデータセンター`
  }
  const catchline = g.debt
    ? 'エビを育てるために300億円借りて、宇宙にデータセンターを建てました。'
    : 'エビとサーバーで借金300億円を完済しました！'
  const rare = g.book.reduce((last, n, id) => (n ? id : last), -1)
  const life = rare > -1 ? '「' + species[rare].name + '」も出荷！' : ''
  return `${catchline}\n🦐 ${number(g.floors)}階建て・累計${quantity(g.shipped)}・図鑑${g.book.filter(Boolean).length}/100種\n${life}みんなの養殖場もリプで見せて！\n#エビデータセンター`
}

// 完済写真の構図。棟と水槽列の四隅から画角を決め、巨大施設でも画像サイズは制限する。
function footprint(g: Game, view: number) {
  const points = [
    [0, 0],
    [0, 3],
    [4.4, 3],
    [4.4, 0],
    [2.4, -2 * (g.farms - 1)],
    [4.4, -2 * (g.farms - 1)],
  ].map(([x, z]) => project({ x, z, h: 0 }, view))
  for (const x of [0, 1])
    for (const z of [1, 3]) points.push(project({ x, z, h: (g.floors - 1) * STEP }, view))
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const left = Math.min(...xs) - 65,
    right = Math.max(...xs) + 65,
    top = Math.min(...ys) - 104,
    bottom = Math.max(...ys) + 82
  const scale = Math.max(0.68, Math.min(2, 1020 / (right - left), 700 / (bottom - top)))
  return { x: (left + right) / 2, y: (top + bottom) / 2, scale }
}
export function makeCard(world: World) {
  const g = world.g
  const complete = !!g.clearedAt && !g.debt
  const rect = footprint(g, world.view)
  const scale = complete ? rect.scale : 2
  const map = surface(1544 / scale, 868 / scale),
    photo = new World(map, g)
  photo.w = map.width
  photo.h = map.height
  photo.view = world.view
  photo.floor = complete ? g.floors : world.floor
  photo.origin = complete ? { x: 1015 / scale, y: 408 / scale } : { x: 481, y: 220 }
  const pivot = center(g, photo.floor, photo.view)
  photo.pan = complete ? { x: pivot.x - rect.x, y: pivot.y - rect.y } : { ...world.pan }
  if (complete) photo.festivalAt = world.time - 1.25
  // 横長のカードに、現在見ている階とカメラの向きを引き継ぐ。
  photo.resizePhoto()
  photo.draw(world.time, 6 - (g.time % 8))
  if (!photo.targets.length) {
    photo.pan = { x: 0, y: 0 }
    photo.draw(world.time, 6 - (g.time % 8))
  }
  const canvas = surface(1544, 868)
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  c.drawImage(map, 0, 0, 1544, 868)
  const shade = c.createLinearGradient(0, 0, 650, 0)
  shade.addColorStop(0, '#040619f7')
  shade.addColorStop(0.58, '#040619cd')
  shade.addColorStop(1, '#06071c00')
  c.fillStyle = shade
  c.fillRect(0, 0, 650, 868)
  const label = (text: string, x: number, y: number, size: number, color: string) => {
    c.font = 'bold ' + size + 'px "Space Mono",DotGothic16,sans-serif'
    c.fillStyle = color
    c.shadowColor = '#030317'
    c.shadowBlur = 4
    c.shadowOffsetY = 4
    c.fillText(text, x, y)
  }
  c.drawImage(creature(0), 40, 38, 112, 98)
  label('エビデータセンター', 168, 102, 49, '#fff4ef')
  label('SHRIMP DATA CENTER', 173, 142, 21, '#a5b7ff')
  label(complete ? '300億円 完済！' : 'DAY ' + number(dayNumber(g)), 65, 248, 34, '#ffdc78')
  const rows = [
    complete
      ? ['完済タイム', duration(g.clearedAt!), '#ffd36e']
      : ['サーバー棟', number(g.floors) + '階建て', '#bda2ff'],
    ['累計出荷', quantity(g.shipped), '#64efff'],
    complete
      ? ['データセンター', number(g.floors) + '階建て ・ 水槽' + number(g.tanks.length) + '基', '#80ffbf']
      : ['生き物図鑑', g.book.filter(Boolean).length + ' / 100種', '#80ffbf'],
    g.record
      ? ['最高日商', compactYen(g.record) + '円', '#ffd36e']
      : ['借金残高', g.debt ? compactYen(g.debt) + '円' : '完済！', '#ff9c8d'],
  ]
  rows.forEach(([k, v, color], i) => {
    label(k, 65, 320 + 119 * i, 25, '#c7cfef')
    label(v, 65, 373 + 119 * i, Math.min(43, Math.floor(600 / v.length)), color)
  })
  label('#エビデータセンター', 65, 810, 28, '#ff9775')
  label(
    complete ? '何分で返せた？' : g.record ? 'この日商を超えられる？' : 'みんなの養殖場も見せて！',
    1095,
    805,
    29,
    '#fff3c5',
  )
  return canvas
}
