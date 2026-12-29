import { Art, surface, ink, stamp } from './art.ts'
import { creature } from './creatures.ts'

const yellow = '#ffd04a',
  w = '#fffcef',
  shade = '#964021',
  mint = '#47efb8',
  silver = '#b7c8eb',
  hot = '#fa5446'
function draw(a: Art, name: string) {
  const r = a.rect.bind(a),
    p = a.path.bind(a)
  if (name === 'rack') {
    a.box(12, 17, 5, 5, 13, ['#999afc', '#504b9a', '#453e78'])
    for (let i = 0; i < 3; i++) {
      const y = 4 + i * 5
      a.poly([2, y, 13, y + 4, 13, y + 9, 2, y + 5], '#7778cb')
      a.line(3, y + 1, 11, y + 4, '#1a193b', 3)
      r(4, y + 2, 2, 1, mint)
      r(8, y + 4, 3, 1, '#b099ff')
      a.line(15, y + 4, 20, y + 2, '#211b53', 2)
      a.line(16, y + 4, 20, y + 2, '#9988ff')
    }
    p([2, 4, 12, 0, 21, 4], '#e5dfff')
    p([2, 4, 12, 8, 21, 4], '#bbadff')
  } else if (name === 'tank') {
    a.oval(12, 19, 10, 4, '#4666a4')
    r(2, 6, 21, 13, '#3076c4')
    a.oval(12, 18, 10, 3, '#368eef')
    r(3, 6, 19, 12, '#17bdef')
    a.oval(12, 5, 10, 4, '#a6ebff')
    a.oval(12, 5, 8, 3, '#276fc0')
    a.oval(12, 6, 7, 2, '#38fcff')
    a.c.drawImage(creature(0), 6, 8, 13, 12)
    r(4, 9, 2, 6, w)
    r(18, 12, 1, 4, '#72ffff')
    r(9, 20, 7, 1, '#7fffff')
  } else if (name === 'expand') {
    for (let j = 0; j < 3; j++)
      a.box(
        12,
        19 - j * 6,
        5,
        5,
        2,
        [
          ['#7c78ec', '#575692', '#443b76'],
          ['#8fa5dc', '#6279bd', '#544f9d'],
          ['#cedbf0', '#8898cb', '#747ba8'],
        ][j],
      )
    r(15, 10, 5, 13, '#093744')
    r(11, 14, 13, 5, '#093744')
    r(16, 11, 3, 11, mint)
    r(12, 15, 11, 3, mint)
  } else if (name === 'care') {
    r(6, 6, 13, 16, '#975139')
    r(4, 10, 17, 10, '#f78032')
    r(6, 8, 13, 12, '#ffbc47')
    r(6, 8, 2, 11, '#ffea91')
    r(5, 4, 15, 4, '#c7612c')
    r(6, 4, 12, 2, yellow)
    r(5, 3, 15, 1, '#fff48d')
    r(4, 10, 17, 8, '#fff2cb')
    r(5, 11, 15, 6, '#4ec6bd')
    a.oval(11, 14, 3, 2, '#ffe07e')
    r(14, 12, 2, 5, '#ffe07e')
    r(9, 13, 1, 1, ink)
    r(18, 8, 1, 10, '#a9573755')
    r(17, 0, 3, 2, hot)
    r(10, 0, 2, 2, '#ffce65')
  } else if (name === 'heat' || name === 'boost') {
    a.poly([8, 1, 16, 7, 16, 14, 20, 7, 22, 16, 17, 22, 7, 22, 2, 16, 4, 8, 7, 11, 10, 7], hot)
    a.poly([6, 11, 8, 13, 12, 6, 16, 15, 19, 12, 18, 19, 14, 22, 9, 22, 5, 18], '#ff9537')
    a.poly([12, 10, 17, 19, 14, 22, 10, 22, 7, 19], yellow)
    a.poly([12, 15, 14, 20, 12, 22, 10, 20], w)
  } else if (name === 'book') {
    a.box(12, 17, 5, 5, 3, ['#ede1bb', '#ba83bf', '#9649ab'])
    a.poly([2, 6, 14, 2, 22, 6, 22, 17, 10, 22, 2, 18], '#663678')
    a.poly([2, 4, 14, 0, 22, 4, 22, 16, 10, 20, 2, 17], '#c176e3')
    a.line(2, 6, 10, 9, '#f2b7f5')
    r(3, 7, 2, 10, '#9c4fb3')
    a.poly([10, 8, 21, 4, 21, 16, 10, 20], '#9152c4')
    a.star(15, 12, 3, yellow)
    r(16, 16, 2, 6, hot)
  } else if (name === 'stats') {
    r(3, 4, 18, 17, '#7c86b5')
    r(3, 4, 17, 16, '#effaff')
    r(6, 12, 3, 5, '#63b3ff')
    r(10, 9, 3, 8, '#966aea')
    r(14, 6, 3, 11, '#25c693')
    r(8, 2, 8, 4, '#6372a3')
    r(10, 1, 4, 2, '#8b9ccc')
    a.oval(18, 17, 5, 5, shade)
    a.oval(18, 16, 5, 5, yellow)
    r(17, 13, 2, 6, '#ee9126')
  } else if (name === 'coin') {
    a.oval(12, 13, 10, 10, '#a75224')
    a.oval(12, 11, 10, 10, yellow)
    a.oval(12, 11, 8, 8, '#e28c12')
    a.oval(12, 12, 7, 7, '#ffbb25')
    r(10, 6, 4, 11, '#ffec72')
    r(10, 6, 2, 10, w)
    p([3, 7, 7, 3, 11, 2], '#fff6a5', 2)
  } else if (name === 'debt') {
    a.poly([6, 1, 18, 1, 15, 7, 21, 13, 22, 19, 19, 22, 5, 22, 2, 19, 3, 13, 9, 7], '#f58a72')
    a.oval(11, 15, 8, 6, '#ffc78e')
    r(7, 6, 10, 2, '#fc4b63')
    p([8, 10, 11, 13, 14, 10], '#ab404d', 2)
    r(11, 13, 2, 7, '#ab404d')
    r(8, 14, 8, 1, '#ab404d')
    r(8, 16, 8, 1, '#ab404d')
  } else if (name === 'flag') {
    r(4, 3, 2, 20, silver)
    r(3, 2, 4, 3, w)
    r(6, 4, 10, 9, yellow)
    r(13, 6, 9, 9, '#ff9740')
    r(6, 5, 8, 6, '#ffdc52')
  } else if (name === 'sun') {
    a.oval(12, 12, 6, 6, yellow)
    a.oval(11, 11, 4, 4, '#ffed80')
    for (let j = 0; j < 8; j++) r(11 + Math.sin(j * 0.785) * 10, 11 + Math.cos(j * 0.785) * 10, 2, 2, yellow)
  } else if (name === 'filter') {
    a.poly([12, 1, 21, 14, 18, 21, 12, 23, 5, 21, 3, 14], '#269be3')
    a.oval(12, 15, 7, 6, '#57dfff')
    r(7, 13, 2, 4, w)
  } else if (name === 'present') {
    r(4, 7, 17, 15, '#eb5559')
    r(2, 6, 21, 5, '#ff7460')
    r(3, 10, 19, 1, '#b93949')
    r(10, 6, 4, 16, yellow)
    p([11, 6, 7, 2, 4, 3, 6, 5, 11, 6, 15, 1, 18, 2, 17, 5, 11, 6], yellow, 2)
  } else if (name === 'robot') {
    r(11, 2, 2, 6, silver)
    r(10, 0, 4, 4, '#ff925c')
    r(11, 0, 2, 2, w)
    r(0, 11, 24, 6, '#768bba')
    r(4, 6, 16, 15, '#879de1')
    r(2, 8, 20, 11, '#cce8ff')
    r(5, 6, 14, 2, w)
    r(2, 8, 2, 7, w)
    r(5, 10, 14, 7, ink)
    r(7, 11, 2, 4, mint)
    r(15, 11, 2, 4, mint)
    r(11, 14, 2, 1, '#84a4c2')
    r(6, 19, 12, 2, '#70cedd')
    r(5, 22, 4, 2, '#98b7f6')
    r(15, 22, 4, 2, '#98b7f6')
  } else if (name === 'settings') {
    for (let i = 0; i < 8; i++) r(10 + Math.cos(i * 0.785) * 8, 10 + Math.sin(i * 0.785) * 8, 5, 5, silver)
    a.oval(12, 12, 8, 8, silver)
    a.oval(12, 12, 4, 4, '#20223e')
  } else if (name === 'trophy') {
    p([7, 5, 2, 5, 2, 9, 6, 13, 9, 13], yellow, 2)
    p([16, 5, 21, 5, 21, 9, 17, 13, 14, 13], yellow, 2)
    r(6, 2, 12, 10, '#ffa832')
    r(8, 2, 8, 12, yellow)
    r(10, 13, 4, 6, '#ffbc3e')
    r(5, 2, 14, 2, '#fff18d')
    r(8, 5, 2, 5, w)
    r(7, 18, 10, 2, yellow)
    r(5, 20, 14, 3, '#aa5330')
    r(9, 20, 6, 2, yellow)
  } else if (name === 'audio' || name === 'mute') {
    a.poly([1, 9, 5, 9, 11, 3, 11, 21, 5, 15, 1, 15], silver)
    if (name === 'mute') {
      a.line(15, 9, 20, 14, hot, 2)
      a.line(20, 9, 15, 14, hot, 2)
    } else {
      p([14, 8, 16, 10, 16, 13, 14, 15], silver, 2)
      p([17, 5, 20, 8, 20, 15, 17, 18], silver, 2)
    }
  } else if (name === 'rotate') {
    p([3, 13, 3, 9, 7, 5, 15, 5, 19, 9, 19, 14, 15, 18, 8, 18], silver, 2)
    a.poly([2, 8, 10, 14, 2, 14], silver)
    r(1, 8, 2, 7, silver)
  } else if (name === 'center') {
    for (const i of [3, 15])
      for (const j of [3, 15]) {
        r(i, j === 3 ? 3 : 19, 6, 2, silver)
        r(i === 3 ? 3 : 19, j, 2, 6, silver)
      }
    a.oval(12, 12, 3, 3, silver)
  } else if (name === 'plus' || name === 'minus') {
    r(4, 11, 17, 3, silver)
    if (name === 'plus') r(11, 4, 3, 17, silver)
  } else if (name === 'camera') {
    r(2, 7, 21, 13, silver)
    r(8, 4, 9, 4, silver)
    a.oval(12, 13, 5, 5, '#323654')
    a.oval(12, 13, 3, 3, '#59e9f6')
    r(19, 9, 2, 2, w)
  }
}
export const robotSprite = () => stamp('careRobot', 24, 24, (a) => draw(a, 'robot'))
const images = new Map<string, string>()
export function url(name: string) {
  if (!images.has(name)) {
    const c = surface(24, 24)
    draw(new Art(c), name)
    images.set(name, c.toDataURL())
  }
  return images.get(name)!
}
export const icon = (name: string) => '<img class="icon" draggable="false" alt="" src="' + url(name) + '">'
export const animal = (id: number) =>
  '<img class="animal" draggable="false" alt="" src="' + creature(id).toDataURL() + '">'
