import { type Game } from './game.ts'
import { action, number } from './hud.ts'
import { icon } from './icons.ts'
import {
  levels,
  balance,
  topics,
  names,
  type Research,
  points,
  speedBonus,
  cleanAt,
  feedAt,
  prices,
} from './research.ts'
import { yen } from './money.ts'

function benefit(k: Research, lv: number) {
  if (k === 'feed') return '満腹度' + [35, 50, 60, 70][lv] + '%で給餌 ・ 1回' + [120, 90, 65, 40][lv] + '万円'
  if (k === 'clean')
    return lv
      ? '水質' + [0, 60, 70, 85][lv] + '%でろ過 ・ 1回' + [180, 120, 85, 45][lv] + '万円'
      : '汚れた水槽を自動でろ過'
  if (k === 'boost') return lv <= 1 ? '蓄熱100%で自動発動' : '自動発動・蓄熱速度 +' + (lv - 1) * 0.5 + 'pt/回'
  return '全水槽の成長速度 +' + Math.round((speedBonus(lv) - 1) * 100) + '%'
}

export function labPanel(g: Game) {
  const free = balance(g)
  const cards = topics
    .map((k) => {
      const lv = g.lab[k],
        price = levels[k][lv]
      const active =
        k === 'feed' ? g.feeder : k === 'clean' ? g.lab.autoClean : k === 'boost' ? g.lab.autoBoost : true
      const control =
        k === 'growth' || !lv
          ? ''
          : action(
              k === 'feed' ? 'feeder' : 'robot:' + k,
              names[k] + (active ? 'を止める' : 'を動かす'),
              active ? 'ON' : 'OFF',
              'toggle ' + (active ? 'active' : ''),
            )
      return `<section class="study">
   <div class="split"><h3>${icon({ feed: 'care', clean: 'filter', boost: 'heat', growth: 'tank' }[k])}${names[k]}</h3>${control}</div>
   <div class="tech-level"><b>Lv.${lv}</b>${levels[k].map((_, i) => '<i class="' + (i < lv ? 'unlocked' : '') + '"></i>').join('')}</div>
   <p>${lv ? benefit(k, lv) : '未研究'}</p>
   ${
     price
       ? `<small>次　${benefit(k, lv + 1)}</small>
   <button class="btn purple" data-action="study:${k}" ${free < price ? 'disabled' : ''}>${free < price ? 'あと ' + number(price - free) + 'pt' : (lv ? '強化' : '研究') + '　−' + number(price) + 'pt'}</button>`
       : '<b class="mint">研究完了</b>'
   }
  </section>`
    })
    .join('')
  return {
    title: '自動化ラボ',
    logo: 'robot',
    wide: true,
    body: `
   <div class="lab-summary">
    <div><span>研究ポイント</span><b>${number(free)} pt</b></div>
    <div><span>自動給餌</span><b>${number(g.lab.fed)}回</b></div>
    <div><span>自動ろ過</span><b>${number(g.lab.cleaned)}回</b></div>
   </div>
   <p>1水槽分の出荷で1pt、初出荷の種類ごとにさらに3pt、注文達成で8pt。研究は増設した水槽にも有効です。</p>
   ${
     !g.lab.feed && !g.lab.clean
       ? `<section class="starter">
     <h3>${icon('care')}${icon('filter')} お世話セット　4pt</h3>
     <p>給餌とろ過を一度に自動化。必要な水槽だけをお世話します。運転費は給餌1回90万円、ろ過1回120万円です。</p>
     ${free >= 4 ? action('study:starter', '給餌とろ過を自動化', '給餌とろ過を自動化　−4pt', 'btn primary') : '<button disabled class="btn">あと' + (4 - free) + 'pt</button>'}
   </section>`
       : ''
   }
   <div class="tech-grid">${cards}</div>
   <small>累計獲得 ${number(points(g))}pt。自動運転は資金不足で休止し、入金後に再開します。ON / OFF はいつでも切り替えられます。</small>`,
  }
}

export function robots(g: Game) {
  const cost = prices(g)
  return `<div class="robots">
 <div>自動給餌 <b>${g.feeder ? 'ON' : 'OFF'}</b>　満腹度${feedAt(g)}%以下 ・ ${yen(cost.feed)}</div>
 <div>自動ろ過 <b>${g.lab.autoClean ? 'ON' : 'OFF'}</b>　${g.lab.clean ? '水質' + cleanAt(g) + '%以下 ・ ' + yen(cost.clean) : 'ラボで研究できます'}</div>
 </div>`
}
