import { Art, blend, ink, stamp } from './art.ts'
import { species, type Form } from './species.ts'

// 触角から尾まで手描きしたドット。水槽・図鑑・トラックのマークで共用。
export const prawn = [
  '..rrrr.......................',
  '.r....rr.......rrr...........',
  '........r....rr...r..........',
  '...rrr...r..r................',
  '......r..rrr.kkkkkkk.........',
  '......kkkkkkkllwwllrkk.......',
  'rr..kklllllllrllrlrlrrkk.....',
  '..rklwwwwllllrrlrrlrrrlrk....',
  '...klllllllllrrlrrlrrrlrsk...',
  '..krrkkkrrrrrrrlrrlrrrsssk...',
  '.krrrkwkrrrrrrrsrrsrrsrrrk...',
  '.krrrkkkrrrllrrssrsssrrrsk...',
  '..krssrrrlllllsskskrllrrsk...',
  '...krrrllllllssk..krrlrrsk...',
  '....kkwwwwssskk...kssrrsk....',
  '......kkkkkkk.....kllssk.....',
  '......r.r.r......krrrsk......',
  '.....r.r.r..rkk..ksssk.......',
  '...........kllrkkrrsk........',
  '...........klrrssssk.........',
  '..........ksssrrkksk.........',
  '..........kkkkrk..kk.........',
  '..............kk.............',
]
const simple: Partial<Record<Form, string[]>> = {
  crab: [
    'rr...r.........r...rr',
    'rlr.rr.........rr.rlr',
    'rllllr..k...k..rllllr',
    '.rrrr..rwr.rwr..rrrr.',
    '..ss..rrrrrrrrr..ss..',
    '...rrrlllllllllrrr...',
    '...rrlkkrrrrrkklrr...',
    '.rrrllkkrrrrrkkllrrr.',
    'r..rrrllllwllllrrr..r',
    '..rs.rrrwwwwwrrr.sr..',
    '.rs..rssrrrrrssr..sr.',
    '.r..rr.........rr..r.',
    '...r.............r...',
  ],
  jelly: [
    '.....lllll.....',
    '...llwwlllll...',
    '..llwwlllllll..',
    '.llwllrrrlllll.',
    '.llllrrrrrrlll.',
    'llrlrrrrrrrlrll',
    'lrrrkkrrrkkrrrl',
    'lrrrkkrrrkkrrrl',
    'rrrrrlllllrrrrr',
    'ssrssrsssrssrss',
    '.r..r..r..r..r.',
    '.l..r..l..r..l.',
    '..l..l.r.l..l..',
    '..r..l.r.l..r..',
    '.l....l.l....l.',
    '.....l...l.....',
  ],
  octo: [
    '.....lllll.....',
    '...llwwlllll...',
    '..lwwwlllrrrl..',
    '.lwwllrrrrrrrl.',
    '.llllrrrrrrrrr.',
    '.rrkkrrrrrkkrr.',
    '.rrkkrrrrrkkrr.',
    '.srrrllwllrrrs.',
    '..srrrlrlrrrs..',
    '...ssrrrrrss...',
    '.rrrrrrrrrrrrr.',
    'rlrsrllrllrsrlr',
    'srsrllrsrllrsrs',
    '..srrs...srrs..',
  ],
  star: [
    '........l........',
    '.......lrl.......',
    '.......lwl.......',
    '......lwrrl......',
    '......lrrrl......',
    'llllllrrrrrllllll',
    '.lwwrrrrrrrrrrll.',
    '..rrrkkrrrkkrss..',
    '...rrkkrrrkkss...',
    '....rrrlllrrs....',
    '....lrrrrrrrs....',
    '...llrrrrrrrss...',
    '...lrrrsssrrrs...',
    '...rrss...ssrs...',
    '..rss.......sss..',
    '..s...........s..',
  ],
  squid: [
    '.......l.......',
    '......lwl......',
    '.....lwwrl.....',
    '....llwrrrl....',
    '...llwrrrrrl...',
    '..llwrrrrrrrl..',
    '.lllrrrrrrrrrl.',
    'rrrrrrrrrrrrrrr',
    'ssrrrrrrrrrrrss',
    '..rrkkrrrkkrr..',
    '..rrkkrrrkkrr..',
    '..srrrlllrrrs..',
    '...sssssssss...',
    '..rr.rr.rr.rr..',
    '.rr..ll.ll..rr.',
    '.l..rr...rr..l.',
    '...r.......r...',
  ],
  horse: [
    '.........r..r..',
    '.......llrrrr..',
    '.....llwwrrrrr.',
    '....llrrrrrrrss',
    '....rkkrrrrrrs.',
    '..lrrkkrrrlrrrs',
    'lrrrrrrrrslrrs.',
    'ssssssslwlrrrs.',
    '......lwlrrss..',
    '.....lwllrr..l.',
    '.....llwllrrllr',
    '.....lwwllrrrr.',
    '......lwlllrr..',
    '.......ssllrrs.',
    '........srrrs..',
    '......rr..rrs..',
    '.....rsrr.rrs..',
    '.....srlrrrs...',
    '......sssss....',
  ],
  penguin: [
    '.....rrrrr.....',
    '....rllrrrr....',
    '...rlrrrrrrr...',
    '..rrrwwrwwwrr..',
    '..rrwkkwkkwrr..',
    '..rrwkkwkkwrr..',
    '..rrwwaaawwrr..',
    '..rrwwwwwwwrr..',
    '.rrwwwwwwwwwrr.',
    'rrrwwwwwwwwwrrr',
    'rsrwwwwwwwwwrsr',
    's.swwwwwwwwws.s',
    '..srwwwwwwwrs..',
    '...sslllllss...',
    '...aaaa.aaaa...',
  ],
  slug: [
    '.rr....rr...........',
    '.ll....ll....r..r...',
    '..l....l....rlrlr...',
    '..rrllrr....rrlrr...',
    '.rlwwlllrrrrllrlr...',
    'rllrrrrllrlllrrrr...',
    'rrkkrrrrrlrrrrrlllr.',
    'rrkkrrrrrrllllrrrrrl',
    'srrrrrllllrrrrrrrsss',
    '.ssllllwwwwwwwwss...',
    '...ssssssssssss.....',
  ],
}
function paint(a: Art, form: Form, col: string, variant: number) {
  const l = blend(col, '#fff4cf', 0.53),
    s = blend(col, '#4a0d40', 0.47),
    w = '#fff9df',
    r = col
  const pal = { k: ink, l, s, w, r, a: '#ffb646' }
  const sprite = form === 'shrimp' ? prawn : simple[form]
  if (sprite) {
    a.sprite(sprite, pal, 16 - Math.floor(sprite[0].length / 2), 14 - Math.floor(sprite.length / 2))
    if (form === 'shrimp' && variant === 1) for (const x of [15, 19]) a.line(x, 9, x + 1, 14, w, 2)
    if (form === 'octo' && variant > 50) {
      a.oval(9, 8, 2, 3, r)
      a.oval(21, 8, 2, 3, r)
    }
    return
  }
  const eye = (x: number, y: number) => {
    a.rect(x, y, 3, 3, ink)
    a.rect(x, y, 1, 1, w)
  }
  if (form === 'lobster') {
    for (const d of [-1, 1]) {
      a.oval(16 + d * 7, 9, 4, 5, r)
      a.oval(16 + d * 7, 5, 1, 3, ink)
      a.rect(14 + d * 7, 8, 2, 3, l)
      a.line(16 + d * 5, 13, 16 + d * 3, 15, r, 2)
      a.line(16 + d, 9, 16 + d * 4, 3, l)
      for (let j = 0; j < 3; j++) a.line(16 + d * 3, 14 + j * 2, 16 + d * 7, 16 + j * 2, s)
      a.oval(16 + d * 2, 23, 2, 2, r)
    }
    for (let k = 0; k < 3; k++) {
      a.oval(16, 21 - 2 * k, 3, 1, s)
      a.rect(14, 20 - 2 * k, 5, 1, l)
    }
    a.oval(16, 12, 4, 5, r)
    eye(12, 10)
    eye(17, 10)
  } else if (form === 'shell') {
    for (let j = 0; j < 7; j++) {
      const x = 16 + Math.round(Math.cos((j * Math.PI) / 6) * 9),
        y = 14 - Math.round(Math.sin((j * Math.PI) / 6) * 7)
      a.oval(x, y, 2, 3, r)
      a.line(14, 19, x - 2, y, j % 2 ? r : l, 4)
    }
    a.oval(16, 18, 9, 4, s)
    a.oval(15, 16, 5, 4, w)
    eye(11, 16)
    eye(17, 16)
  } else if (form === 'ray') {
    a.poly([3, 9, 12, 11, 19, 5, 17, 11, 27, 14, 16, 19, 12, 24, 11, 18], r)
    a.oval(13, 14, 6, 5, l)
    eye(8, 13)
    eye(13, 13)
    a.line(21, 14, 28, 17, s)
  } else if (form === 'eel') {
    for (let x = 28; x > 5; x--) {
      const y = 14 + Math.sin(x * 0.38 + 1) * 3
      a.oval(x, y, 2, x < 20 ? 3 : 2, r)
      a.rect(x, y + 1, 1, 2, l)
    }
    a.oval(8, 12, 5, 4, r)
    eye(6, 10)
  } else if (form === 'turtle' || form === 'otter' || form === 'axolotl') {
    a.oval(24, 14, 5, 2, s)
    for (let i = 0; i < 2; i++) a.oval(13 + 9 * i, 19, 2, 3, s)
    a.oval(17, 14, 9, 6, r)
    a.oval(17, 12, 7, 4, l)
    if (form === 'axolotl') {
      for (let j = 0; j < 3; j++) a.line(6, 12, 3, 7 + j * 4, s, 2)
      for (let j = 0; j < 3; j++) a.line(14, 12, 17, 7 + j * 4, s, 2)
    }
    if (form === 'otter') {
      a.oval(6, 7, 2, 2, s)
      a.oval(14, 7, 2, 2, s)
    }
    a.oval(10, 13, 7, 6, form === 'turtle' ? '#79ce73' : r)
    a.oval(10, 16, 4, 2, l)
    eye(5, 11)
    eye(11, 11)
  } else {
    const round = form === 'urchin' || form === 'puffer' || form === 'angler'
    if (!round) {
      a.poly([10, 10, 17, 4, 18, 10], s)
      a.poly([18, 14, 28, 7, 27, 14, 28, 21], r)
      if (form === 'fancy') a.poly([20, 15, 26, 13, 29, 23], l)
    }
    if (form === 'urchin' || form === 'puffer')
      for (let j = 0; j < 16; j++)
        a.line(15, 14, 15 + Math.cos(j * 0.393) * 11, 14 + Math.sin(j * 0.393) * 11, s, 2)
    const cy = form === 'shark' ? 4 : round ? 8 : 6
    a.oval(14, 14, round ? 8 : 10, cy, r)
    a.oval(13, 14 + cy - 2, 7, 2, l)
    if (form === 'stripe') for (const dx of [12, 18]) a.rect(dx, 9, 3, 10, w)
    if (form === 'whale') {
      a.rect(5, 10, 9, 5, r)
      a.path([14, 8, 14, 4, 11, 3], '#77eaff')
      a.line(14, 4, 17, 2, '#77eaff')
    }
    if (form === 'angler') {
      a.path([16, 7, 13, 3, 8, 4, 7, 6], r)
      a.oval(7, 6, 2, 2, '#fffa64')
    }
    a.rect(14, 14, 4, 2, s)
    a.rect(16, 13, 3, 1, l)
    eye(7, 12)
    if (round) eye(16, 12)
    if (form === 'shark') a.rect(4, 15, 6, 1, w)
  }
}
export function creature(id: number) {
  const s = species[id]
  return stamp('life' + id, 32, 28, (a) => {
    const raw = stamp('sprite' + id, 32, 28, (b) => paint(b, s.form, s.color, id))
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      a.image(raw, u, v)
    a.c.globalCompositeOperation = 'source-in'
    a.rect(0, 0, 32, 28, ink)
    a.c.globalCompositeOperation = 'source-over'
    a.image(raw, 0, 0)
    if (s.dream) {
      a.star(27, 6, 2, '#fff796')
      a.star(4, 21, 1, '#ffe796')
    }
  })
}
