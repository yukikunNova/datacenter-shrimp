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
export function challenge(search: string) {
  const value = new URLSearchParams(search).get('record') || ''
  const amount = Number(value) * (new URLSearchParams(search).get('v') === '2' ? 1 : MAN)
  return /^\d+$/.test(value) && Number.isSafeInteger(amount) ? amount : 0
}
export const rival = typeof location === 'undefined' ? 0 : challenge(location.search)
export function postText(g: Game) {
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

export function makeCard(world: World) {
  const g = world.g
  const map = surface(772, 434),
    photo = new World(map, g)
  photo.w = 772
  photo.h = 434
  photo.view = world.view
  photo.floor = world.floor
  photo.origin = { x: 481, y: 220 }
  photo.pan = { ...world.pan }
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
  label('DAY ' + number(dayNumber(g)), 65, 248, 34, '#ffdc78')
  const rows = [
    ['サーバー棟', number(g.floors) + '階建て', '#bda2ff'],
    ['累計出荷', quantity(g.shipped), '#64efff'],
    ['生き物図鑑', g.book.filter(Boolean).length + ' / 100種', '#80ffbf'],
    g.record
      ? ['最高日商', compactYen(g.record) + '円', '#ffd36e']
      : ['借金残高', g.debt ? compactYen(g.debt) + '円' : '完済！', '#ff9c8d'],
  ]
  rows.forEach(([k, v, color], i) => {
    label(k, 65, 320 + 119 * i, 25, '#c7cfef')
    label(v, 65, 373 + 119 * i, Math.min(43, Math.floor(600 / v.length)), color)
  })
  label('#エビデータセンター', 65, 810, 28, '#ff9775')
  label(g.record ? 'この日商を超えられる？' : 'みんなの養殖場も見せて！', 1095, 805, 29, '#fff3c5')
  return canvas
}
