import {
  type Game,
  type Kind,
  nextStep,
  PERIOD,
  income,
  summary,
  growth,
  allocate,
  careQuote,
  price,
  capacity,
  upgradeCost,
} from './game.ts'
import { yen } from './money.ts'
import { Art, stamp, ink } from './art.ts'
import { creature } from './creatures.ts'
import { species } from './species.ts'
import type { World } from './world.ts'

// ヘルメットをかぶったエビの現場主任。水槽の原画を使う。
export function foreman() {
  return stamp('foreman', 36, 34, (a: Art) => {
    a.image(creature(0), 1, 6)
    a.oval(14, 10, 9, 7, ink)
    a.oval(14, 10, 8, 6, '#ff9e2c')
    a.rect(9, 6, 9, 5, '#ffce4e')
    a.rect(11, 3, 4, 8, '#ffe96a')
    a.rect(6, 10, 17, 3, ink)
    a.rect(2, 10, 22, 3, ink)
    a.rect(3, 10, 20, 2, '#ffdf65')
    a.rect(11, 5, 1, 5, '#fffabb')
    a.star(28, 5, 2, '#ffe96a')
  }).toDataURL()
}

export function buildEffect(g: Game, kind: Kind) {
  const { heat: total, used, free: available } = summary(g)
  if (kind === 'rack')
    return (
      '毎秒+' +
      yen(income(g, { id: 0, level: 1 }) * (g.boost ? 2 : 1)) +
      '　発生 ' +
      total +
      '→' +
      (total + 10) +
      ' kW'
    )
  const heat = species[0].heat
  const free = available - heat
  if (free < 0) return -free + ' kW不足・成長が遅くなる'
  return '使用 ' + used + '→' + (used + heat) + ' kW　残り ' + free + ' kW'
}

export function heatFix(g: Game) {
  const space = capacity(g, 'rack') > g.racks.length
  const cheapest = g.racks.reduce((a, b) =>
    a.level < b.level || (a.level === b.level && a.id < b.id) ? a : b,
  )
  const level = cheapest.level
  if (space && (level >= 5 || price(g, 'rack') <= upgradeCost(level)))
    return { key: 'jump:rack', label: 'サーバーを増やす' }
  if (level < 5)
    return { key: 'unit:rack:' + cheapest.id, label: 'サーバー ' + (cheapest.id + 1) + ' を強化' }
  return { key: 'expand', label: 'サーバー棟を増築' }
}

export function careHint(g: Game) {
  const hungry = g.tanks.filter((t) => t.food < 20).length
  const dirty = g.tanks.filter((t) => t.water < 45).length
  if (g.guide.show && nextStep(g) === 'clean')
    return '次は「一括ろ過」。食べ残しを取り除いて水質を100%に戻しましょう。'
  if (hungry && dirty)
    return '空腹 ' + hungry + '基・水の汚れ ' + dirty + '基。先に餌をあげてから、まとめてろ過しましょう。'
  if (hungry) return hungry + '基がお腹を空かせています。給餌で成長が速くなります。'
  if (dirty) return dirty + '基の水が汚れています。ろ過すると水質が100%に戻ります。'
  if (g.guide.show && nextStep(g) === 'feed')
    return 'まずは「一括給餌」。成長が速くなります。食べ残しで汚れた水は次にろ過しましょう。'
  return '水もお腹も大丈夫。満腹に近いときに餌を足すほど、食べ残しで水が汚れます。'
}

function truckInfo(g: Game) {
  const waiting = g.waiting.reduce((total, n) => total + n, 0)
  const left = PERIOD - (g.time % PERIOD)
  if (waiting) return waiting + '匹が集荷待ち。あと' + left + '秒でトラックに積み込みます。'
  const rates = allocate(g)
  const next = Math.min(
    ...g.tanks.map((t, i) => Math.ceil((1 - t.progress) / growth(t, rates[i]) / (g.boost ? 3 : 1))),
  )
  return (
    '成長が100%になると、8秒ごとのトラックが回収。' +
    (next <= left ? '次の便まであと' + left + '秒。' : '飼育中です。')
  )
}
function instruction(g: Game, w: World) {
  const step = nextStep(g)
  if (step === 'complete') return null
  const index = { rack: 1, tank: 2, feed: 3, clean: 3, ship: 4, invoice: 4 }[step]
  const tip = (title: string, detail: string, action: string, label: string, focus = '') => ({
    step,
    index,
    title,
    detail,
    action,
    label,
    focus,
  })
  if (w.mode) {
    const cost = price(g, w.mode)
    if (g.money < cost) {
      return tip(
        'あと' + yen(cost - g.money),
        g.paused
          ? '一時停止中です。時間を動かすと利用料と出荷の売上が入ります。'
          : '利用料と出荷の売上が入るまで待ちましょう。',
        g.paused ? 'pause' : '',
        g.paused ? '時間を動かす' : '×で建設をキャンセル',
      )
    }
    if (w.mode === 'tank' && summary(g).free < species[0].heat) {
      const fix = heatFix(g)
      return tip('このままだと熱不足', buildEffect(g, 'tank') + '。先に熱を増やせます。', fix.key, fix.label)
    }
    const type = w.mode === 'rack' ? 'サーバー' : '水槽'
    return tip(
      w.pin !== undefined ? '建設場所を選択中' : type + 'の建設場所',
      w.pin !== undefined
        ? '下の「ここに建設」で確定。別の＋を押せば場所を変更できます。'
        : '光る＋を押すと建設。場所に迷ったら「おまかせ建設」へ。',
      '',
      w.mode === 'rack' ? '排熱 +10 kWで水槽を温めます' : 'クルマエビの飼育が始まります',
    )
  }
  switch (step) {
    case 'rack':
      return tip(
        '300億円、エビで返そう！',
        'まずはサーバーを1台。利用料を稼ぎ、その熱でエビを育てます。',
        'rack',
        'サーバーを選ぶ',
        'rack',
      )
    case 'tank':
      return tip(
        '次はエビの水槽！',
        'サーバーの熱を水槽へ自動転送。水槽を1基増やすと出荷も増えます。',
        'tank',
        '水槽を選ぶ',
        'tank',
      )
    case 'feed': {
      const ready = careQuote(g, 'feed').units.length
      return ready
        ? tip(
            'エビに餌をあげよう',
            '「飼育」を開いて一括給餌。お腹がいっぱいになると成長が速くなります。',
            'care',
            '飼育を開く',
            'care',
          )
        : tip(
            'お腹が空くまで待とう',
            '満腹度85%以下で餌をあげられます。',
            g.paused ? 'pause' : 'speed:5',
            g.paused ? '時間を動かす' : '5倍速にする',
          )
    }
    case 'clean':
      return tip(
        '食べ残しをろ過しよう',
        '餌で汚れた水は「一括ろ過」で回復。きれいな水ほど速く育ちます。',
        'care',
        '飼育を開く',
        'care',
      )
    case 'ship':
      return tip(
        'トラックの集荷を見よう',
        truckInfo(g),
        w.express ? 'stopExpress' : 'express',
        w.express ? '早送りをやめる' : '集荷まで早送り',
      )
    case 'invoice':
      return tip(
        '出荷成功！ ' + g.guide.receipt!.count + '匹',
        '売上 ' + yen(g.guide.receipt!.value) + ' が入りました。開業祝いの1億円を受け取ろう。',
        'invoice',
        '出荷明細を見る',
      )
  }
}

export function updateGuide(g: Game, w: World) {
  const el = document.getElementById('guide')!
  const tip = g.guide.show ? instruction(g, w) : null
  el.hidden = !tip
  document.getElementById('mission')!.hidden = !!tip
  document.getElementById('storyLink')!.hidden = g.readStory || !!tip
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.tool'))
    btn.classList.toggle('suggest', btn.dataset.action === tip?.focus)
  if (!tip) {
    delete el.dataset.key
    el.removeAttribute('data-step')
    return
  }
  const { title, step, index, detail, action, label } = tip
  const key = step + action + label + title
  if (el.dataset.key !== key) {
    el.dataset.step = step
    el.dataset.key = key
    el.innerHTML = `<div class="guide-head"><span>開業ガイド ${index}/4</span><div class="steps">${[1, 2, 3, 4].map((i) => '<i class="' + (i <= index ? 'lit' : '') + '"></i>').join('')}</div>
   <button data-action="skipGuide">スキップ</button></div>
   <div class="guide-copy"><button data-action="story" title="はじまりの物語" aria-label="はじまりの物語"><img src="${foreman()}" alt=""></button><div><b>${title}</b><p></p></div></div>
   ${action ? '<button class="guide-next" data-action="' + action + '">' + label + '</button>' : '<div class="guide-price">' + label + '</div>'}`
  }
  el.querySelector('p')!.textContent = detail
}
