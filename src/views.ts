import { labPanel, robots } from './lab.ts'
import { balance, speedBonus } from './research.ts'
import { ranking, onlineView, trial } from './ranking.ts'
import { offers, customer, orderGoal, orderReward, delivered } from './orders.ts'
import { careHint, heatFix } from './guide.ts'
import { MAN, OKU } from './money.ts'
import { Art, stamp } from './art.ts'
import { computer, worker, truck } from './dock.ts'
import { tank, rack } from './buildings.ts'
import { species, quantity } from './species.ts'
import {
  type Game,
  type Plan,
  contracts,
  payments,
  dayRevenue,
  dayNumber,
  netProfit,
  rushOffer,
  stockCost,
  cadence,
  secondsLeft,
  durationFor,
  switchTargets,
  type Sale,
  harvests,
  population,
  unitPrice,
  saleLines,
  type Kind,
  type Tank,
  summary,
  quest,
  price,
  capacity,
  DEBT,
  demand,
  income,
  growth,
  market,
  allocate,
  bonus,
  unlocked,
  needFor,
  PERIOD,
  careQuote,
  nextStep,
  readyQuests,
  upgradeCost,
} from './game.ts'
import { action, number, yen } from './hud.ts'
import { icon, animal } from './icons.ts'
import { xInvite, rival, postText } from './share.ts'

type Panel = { title: string; body: string; logo: string; wide?: boolean }
const btn = (key: string, label: string, cls = '') => action(key, label, label, 'btn ' + cls)
const costBtn = (g: Game, key: string, title: string, cost: number, cls = '') =>
  `<button class="btn ${cls}" data-action="${key}" ${cost > g.money ? 'disabled' : ''}><span>${title}</span><strong>${cost > g.money ? 'あと ' + yen(cost - g.money) : yen(cost)}</strong></button>`
const pair = (tag: string, value: string, cls = '') =>
  `<div class="pair"><span>${tag}</span><b class="${cls}">${value}</b></div>`
const full = (n: number) => Math.floor(n) + '%'
const track = (n: number) => `<span class="track"><i style="width:${Math.min(n, 100)}%"></i></span>`
const group = (...items: string[]) => '<div class="actions">' + items.join('') + '</div>'
const label = (t: Tank) => '水槽 ' + (t.id + 1)
const next = (g: Game) =>
  unlocked(g) === 100
    ? '全100種を飼育できます'
    : 'あと ' + number(needFor(unlocked(g)) - harvests(g)) + '回収穫で5種解放'
const arrival = (g: Game) => durationFor(g, PERIOD - (g.time % PERIOD))
function harvestQuote(g: Game, id: number) {
  const s = species[id],
    price = unitPrice(g, id)
  return `<div class="yield">
  <div class="split"><b>1水槽分の出荷見込み</b>${price !== s.unitPrice ? '<em>本日 2倍</em>' : '<small>通常価格</small>'}</div>
  <div class="equation"><span>${yen(price)} × ${quantity(s.batchSize)}</span><strong>${yen(s.batchSize * price)}</strong></div>
  <small>原価・運送費 −${yen(stockCost(g, id))}　手取り ${yen(s.batchSize * price - stockCost(g, id))}</small>
  <small>通常は1匹 ${yen(s.unitPrice)} ・ 集荷時の価格で精算</small>
 </div>`
}
function invoiceRows(rows: Sale[], history = false) {
  return (
    '<div class="receipt-items">' +
    rows
      .map((r) => {
        const s = species[r.id]
        return saleLines(r)
          .map(
            (line) => `<div class="sale-line">
  ${animal(r.id)}
  <span>${history ? '<small>DAY ' + Math.ceil(r.time / 60) + '</small> ' : ''}${s.name}${line.gold ? ' ★ 金色' : ''}
  <small class="math">${yen(line.price)} × ${quantity(line.count)}</small>${history && r.cost ? '<small>原価・運送費 −' + yen((r.cost * line.count) / r.count) + '</small>' : ''}</span>
  <b>${yen(line.price * line.count)}</b></div>`,
          )
          .join('')
      })
      .join('') +
    '</div>'
  )
}
function info(g: Game, id: number) {
  const s = species[id]
  return `<div class="animalInfo ${s.dream ? 'dream' : ''}">${animal(id)}<div>
 <small>No.${String(id + 1).padStart(3, '0')}　${s.dream ? '空想種' : '実在種'}　${g.book[id] ? quantity(g.book[id]) + '出荷' : '未出荷'}</small>
 <h3>${s.name}</h3><p>${s.note}</p>
 </div></div>
 <div class="numbers">
 ${pair('適温', s.temp + '℃')}${pair('必要な熱', s.heat + ' kW')}
 ${pair('成長の目安', durationFor(g, Math.ceil(s.seconds / speedBonus(g.lab.growth))) + '秒')}${pair('1水槽あたり', quantity(s.batchSize), 'cyan')}
 </div>${harvestQuote(g, id)}`
}
function picker(g: Game, dest: number, filter: string): Panel {
  const open = unlocked(g)
  const show = species.filter((s) =>
    filter === 'market'
      ? s.id < open && s.id % 5 === market(g)
      : filter === 'ready'
        ? s.id < open
        : filter === 'real'
          ? !s.dream
          : filter === 'dream'
            ? s.dream
            : true,
  )
  const content = show
    .map((s) => {
      const locked = s.id >= open
      return `<button class="entry ${locked ? 'locked' : ''} ${s.dream ? 'dream' : ''}" data-action="life:${s.id}:${dest}">
   <small>${String(s.id + 1).padStart(3, '0')}</small>${!locked && s.id % 5 === market(g) ? '<b class="double">×2</b>' : ''}${animal(s.id)}<span>${s.name}</span>
   <small>${locked ? number(needFor(s.id)) + '回で解放' : g.book[s.id] ? '✓ 出荷済み' : '育成可能'}</small>
  </button>`
    })
    .join('')
  return {
    title: dest === -1 ? '生き物図鑑' : '水槽 ' + (dest + 1) + ' の生き物を選ぶ',
    logo: 'book',
    wide: true,
    body: `
 <div class="split"><b>出荷済み ${g.book.filter(Boolean).length} / 100種</b><small>${next(g)}</small></div>
 <div class="tabs">${[
   ['all', 'すべて'],
   ['ready', '育成可能'],
   ['real', '実在種'],
   ['dream', '空想種'],
 ]
   .map(([key, l]) => btn('filter:' + dest + ':' + key, l, key === filter ? 'active' : ''))
   .join('')}</div>
 ${action('filter:' + dest + ':' + (filter === 'market' ? 'all' : 'market'), filter === 'market' ? '全種類に戻る' : '本日の買取2倍', icon('coin') + (filter === 'market' ? '買取2倍の種を表示中　×' : '本日の買取2倍　' + Math.floor(open / 5) + '種を見る　›'), 'market-tab ' + (filter === 'market' ? 'active' : ''))}
 <div class="gallery">${content}</div>`,
  }
}
function speciesView(g: Game, id: number, dest: number): Panel {
  const s = species[id],
    available = id < unlocked(g)
  const t = g.tanks.find((t) => t.id === dest)
  const balance = summary(g)
  const heat = t ? balance.used + s.heat - species[t.species].heat : 0
  const group = switchTargets(g, id)
  const targets = g.tanks.filter((t) => t.species !== id)
  const rows = targets
    .map((t) =>
      action(
        'life:' + id + ':' + t.id,
        label(t),
        animal(t.species) +
          '<span>' +
          label(t) +
          '　' +
          quantity(species[t.species].batchSize) +
          '<b>' +
          species[t.species].name +
          '</b></span><small>成長 ' +
          full(t.progress * 100) +
          '　›</small>',
        'unit',
      ),
    )
    .join('')
  return {
    title: s.name,
    logo: 'book',
    body:
      info(g, id) +
      (!available
        ? `<p>累計 ${number(needFor(id))} 回の収穫で解放。あと ${number(needFor(id) - harvests(g))} 回分を出荷しましょう。1水槽分が1回です。</p>`
        : t
          ? t.species === id
            ? '<p>この水槽ですでに飼育中です。</p>'
            : `<p>${label(t)}の${species[t.species].name}（成長 ${full(t.progress * 100)}）を入れ替えます。成長は0%に戻ります。集荷待ちの生き物は残ります。</p>
   ${pair('入れ替え費用', '無料', 'mint')}
   ${pair('熱の使用量', balance.used + ' → ' + heat + ' / ' + balance.heat + ' kW', heat > balance.heat ? 'warn' : 'mint')}
   ${heat > balance.heat ? '<b class="warn">' + (heat - balance.heat) + ' kW不足・成長が遅くなる</b>' : ''}
   ${btn('change:' + id + ':' + dest, 'この水槽で育てる', 'primary')}`
          : rows
            ? (group.length > 1
                ? btn('checkGroup:' + id, group.length + '基まとめて入れ替え　›', 'purple')
                : '') +
              '<h3>入れ替える水槽を選ぶ</h3>' +
              rows
            : '<p>すべての水槽で飼育中です。</p>'),
  }
}
function checkGroup(g: Game, id: number) {
  const rows = switchTargets(g, id)
  const s = species[id],
    stats = summary(g)
  const used = rows.reduce((n, t) => n + s.heat - species[t.species].heat, stats.used)
  return {
    title: 'まとめて入れ替え',
    logo: 'robot',
    body: `
 <div class="animalInfo">${animal(id)}<div><h3>${s.name}</h3><b class="cyan">${rows.length}基で${quantity(s.batchSize * rows.length)}を飼育</b></div></div>
 ${pair('熱の使用量', stats.used + ' → ' + used + ' / ' + stats.heat + ' kW', used > stats.heat ? 'warn' : 'mint')}
 ${used > stats.heat ? '<p class="warn">' + (used - stats.heat) + ' kW不足し、成長が遅くなります。</p>' : ''}
 <p>ロボが成長の浅い順に選びました。受注中の種と営業中の特急便の対象は残します。</p>
 ${rows.map((t) => pair(label(t) + '　' + species[t.species].name, '成長 ' + full(t.progress * 100))).join('')}
 <p>選んだ水槽の成長は0%に戻ります。集荷待ちの分はそのまま出荷します。</p>
 ${btn('changeGroup:' + id, 'この' + rows.length + '基で育てる', 'primary')}${btn('back', '1基ずつ選ぶ')}`,
  }
}
function expansion(g: Game): Panel {
  const top = g.floors,
    units = g.farms
  return {
    logo: 'expand',
    title: '施設を増築',
    body: `
 ${pair('所持金', yen(g.money), 'gold')}
 <section><h3>${icon('rack')}サーバー棟　${top}階 → ${top + 1}階</h3>
 <p>上にフロアを重ねて、サーバーを6台増やせます。画面左の ▲ ▼ で階を移動できます。</p>
 ${pair('空き区画', number(capacity(g, 'rack') - g.racks.length) + ' / ' + number(capacity(g, 'rack')))}
 ${costBtn(g, 'extend:floor', 'フロアを追加', price(g, 'floor'), 'purple')}</section>
 <section><h3>${icon('tank')}養殖場　${units}区画 → ${units + 1}区画</h3>
 <p>ドックを横に広げて、水槽を4基増やせます。</p>
 ${pair('空き区画', number(capacity(g, 'tank') - g.tanks.length) + ' / ' + number(capacity(g, 'tank')))}
 ${costBtn(g, 'extend:farm', '養殖場を拡張', price(g, 'farm'), 'primary')}</section>
 <small>増築費は土地と床のみ。サーバー・水槽は設置時に別途購入します。</small>`,
  }
}
function careButtons(g: Game, t?: Tank) {
  const all = t ? '' : '一括'
  const feed = careQuote(g, 'feed', t?.id),
    clean = careQuote(g, 'clean', t?.id)
  const arg = t ? ':' + t.id : ''
  return group(
    feed.cost
      ? costBtn(
          g,
          'feed' + arg,
          t ? '餌をあげる' : all + '給餌　' + feed.units.length + '基',
          feed.cost,
          'orange' + (g.guide.show && nextStep(g) === 'feed' ? ' point' : ''),
        )
      : '<button class="btn" disabled>満腹度85%以下で給餌</button>',
    clean.cost
      ? costBtn(
          g,
          'clean' + arg,
          all + 'ろ過' + (t ? '' : '　' + clean.units.length + '基'),
          clean.cost,
          'primary' + (g.guide.show && nextStep(g) === 'clean' ? ' point' : ''),
        )
      : '<button class="btn" disabled>水はきれいです</button>',
  )
}
function husbandry(g: Game): Panel {
  return {
    logo: 'care',
    title: '飼育と水質管理',
    body: `
 ${pair('所持金', yen(g.money), 'gold')}
 <p class="care-call">${careHint(g)}</p>
 ${careButtons(g)}
 <small>給餌は満腹度85%以下、ろ過は水質99%未満の水槽が対象です。上の金額は対象全体の合計です。</small>
 ${btn('lab', '自動化ラボ　' + number(balance(g)) + 'pt', 'purple')}
 ${robots(g)}
 <section><h3>飼育設備</h3>
 ${btn('feeder', '自動給餌　' + (g.feeder ? 'ON' : 'OFF'), g.feeder ? 'active' : '')}
 <p>給餌・ろ過ロボの導入と強化は自動化ラボから。お金が足りなくても生き物は死にません。</p>
 ${g.filter < 3 ? costBtn(g, 'improve', '循環ろ過 Lv.' + g.filter + ' → ' + (g.filter + 1), 8000 * MAN * g.filter) : '<b class="mint">循環ろ過 Lv.3　最大</b>'}
 <p>全水槽の水を常に浄化。Lv.2で通常の汚れを、Lv.3で強化した水槽の汚れも取り除けます。</p></section>
 <h3>水槽ごとにお世話</h3>
 ${g.tanks.map((t) => action('unit:tank:' + t.id, label(t), animal(t.species) + '<span>' + label(t) + '<b>' + species[t.species].name + '</b></span><small>満腹 ' + full(t.food) + '<br>水質 ' + full(t.water) + '</small>', 'unit')).join('')}`,
  }
}
function thermal(g: Game): Panel {
  const { heat, used, free } = summary(g),
    delivery = allocate(g)
  return {
    logo: 'heat',
    title: '宇宙熱転送',
    body: `
 <div class="numbers">${pair('発生', number(heat) + ' kW')}${pair('必要', number(used) + ' kW')}
 ${pair(free < 0 ? '不足' : '余熱', number(Math.abs(free)) + ' kW', free < 0 ? 'warn' : 'mint')}
 ${pair('蓄熱', full(g.charge), 'gold')}</div>
 ${btn(heatFix(g).key, heatFix(g).label, free < 0 ? 'orange' : '')}
 <p>結晶が全フロアの排熱を回収。30℃を超える水槽にも転送できます。余熱が多いほどブーストの充電が速くなります。</p>
 ${g.boost ? '<b class="gold">ブースト中　残り ' + durationFor(g, g.boost) + '秒</b>' : g.charge >= 100 ? btn('burst', '熱ブーストを使う', 'orange') : track(g.charge)}
 <small>100%で${durationFor(g, 15)}秒間、成長3倍・サーバー収入2倍。</small>
 <h3>熱を届ける順番</h3>
 <p>${free < 0 ? '排熱不足で成長が減速中。発生量を増やすか、優先する水槽を選びましょう。' : '全水槽が適温です。熱が足りなくなったときは、指定の水槽に優先して届けます。'}</p>
 ${btn('priority:-1', '全水槽に均等に配分', g.priority === -1 ? 'active' : '')}
 ${g.tanks
   .map((t, i) => {
     const s = species[t.species],
       priority = t.id === g.priority
     return action(
       'priority:' + t.id,
       label(t) + 'を優先',
       animal(s.id) +
         '<span>' +
         label(t) +
         '　' +
         s.name +
         '<b>' +
         Math.floor(s.temp * delivery[i]) +
         ' / ' +
         s.temp +
         '℃　' +
         full(delivery[i] * 100) +
         '</b></span><small>' +
         (priority ? '★ 優先中' : '優先する') +
         '</small>',
       'unit ' + (priority ? 'active' : ''),
     )
   })
   .join('')}`,
  }
}
function equipment(g: Game, kind: Kind, id: number): Panel {
  const unit = (kind === 'rack' ? g.racks : g.tanks).find((r) => r.id === id)!
  const next = unit.level + 1
  const upgrade =
    next > 5
      ? '<p>最大レベルです。</p>'
      : costBtn(
          g,
          'upgrade:' + kind + ':' + id,
          '強化 Lv.' + unit.level + ' → ' + next,
          upgradeCost(unit.level),
          'purple',
        )
  const find = btn('find:' + kind + ':' + id, 'マップで見る')
  if (kind === 'rack')
    return {
      logo: 'rack',
      title: Math.floor(id / 6) + 1 + 'F　サーバー ' + (id + 1),
      body: `
 ${pair('所持金', yen(g.money), 'gold')}
 <section><h3>サーバー Lv.${unit.level}</h3>
 ${pair('利用料', yen(income(g, unit)) + ' / ' + cadence(g) + '秒', 'mint')}${pair('発生する排熱', contracts[g.day.plan].heat * unit.level + ' kW', 'gold')}
 ${pair('電気代', yen(unit.level * 10 * MAN) + ' / ' + cadence(g) + '秒', 'warn')}
 <p>今の契約で強化すると、電気代を引いた収入が${cadence(g)}秒あたり ${yen((contracts[g.day.plan].rate + bonus(g) * 2 - 10) * MAN)}、排熱が${contracts[g.day.plan].heat} kW増えます。</p>${upgrade}</section>${find}
 ${btn('heat', '熱の振り分けを見る')}`,
    }
  const i = g.tanks.findIndex((t) => t.id === id)
  const t = g.tanks[i],
    s = species[t.species],
    supply = allocate(g)[i]
  const rate = growth(t, supply, g) * (g.boost ? 3 : 1)
  return {
    logo: 'tank',
    title: label(t) + '　Lv.' + t.level,
    body: `
 <div class="animalInfo">${animal(s.id)}<div><h3>${s.name}</h3>
 <small>${s.dream ? '空想種' : '実在種'}</small><b class="cyan">　${quantity(s.batchSize)}を飼育中</b>
 </div></div>
 ${harvestQuote(g, s.id)}
 ${pair('成長 ' + full(t.progress * 100), rate ? '現在の速さであと約' + durationFor(g, Math.ceil((1 - t.progress) / rate)) + '秒' : t.food === 0 ? '成長停止中 ・ 餌が必要' : '成長停止中 ・ ろ過が必要', rate ? 'mint' : 'warn')}
 ${track(t.progress * 100)}
 <div class="numbers">
 ${pair('満腹度', full(t.food), t.food < 20 ? 'warn' : 'gold')}${pair('水質', full(t.water), t.water < 45 ? 'warn' : 'cyan')}
 ${pair('水温', Math.floor(supply * s.temp) + ' / ' + s.temp + '℃')}
 ${pair('必要な熱', demand(t) + ' kW')}</div>
 ${careButtons(g, t)}
 ${group(btn('book:' + id, '生き物を変更'), btn('heat', '熱転送 ' + full(100 * supply)))}
 <p>強化で基本の成長速度が55%分上がり、必要な熱が2 kW増え、水が汚れやすくなります。</p>
 ${upgrade}${find}`,
  }
}
function finance(g: Game): Panel {
  const { full: amount, options } = payments(g)
  return {
    title: '借金の返済',
    logo: 'debt',
    body: `
 ${pair('所持金', yen(g.money), 'gold')}
 <section>${pair('借金残高', yen(g.debt), 'warn')}
 ${track(100 * (1 - g.debt / DEBT))}
 ${pair('返済済み', yen(DEBT - g.debt) + ' / ' + yen(DEBT))}
 <p>無利息、期限なし。60億円返すごとに、サーバーの利用料がLv.1につき2万円ずつ上がります。</p>
 ${pair('現在の上乗せ', '+' + yen(bonus(g) * 2 * MAN) + ' / ' + cadence(g) + '秒', 'mint')}</section>
 ${
   !g.debt
     ? '<h3 class="gold">完済！ ここからは宇宙一の養殖場を目指そう。</h3>' +
       btn('share', '完済をシェア', 'primary')
     : group(...options.map((n) => costBtn(g, 'pay:' + n, '返済', n))) +
       (amount > 0
         ? costBtn(g, 'pay:' + amount, g.debt === amount ? '完済する' : '所持金を全額返済', amount, 'orange')
         : '<p>次の入金を待ちましょう。</p>') +
       btn(
         'auto',
         '電気代・出荷原価を引いた30%を自動返済　' + (g.auto ? 'ON' : 'OFF'),
         g.auto ? 'active' : '',
       )
 }
 ${btn('stats', '経営状況を見る')}`,
  }
}
function projections(g: Game, plan: Plan) {
  const stats = summary(g, plan),
    cfg = contracts[plan]
  const available = stats.heat - stats.used
  return `<div class="plan-preview"><b>電気代引き後 +${yen(stats.rate - stats.power)}/${plan === 'opening' ? '秒' : '3秒'}</b><span class="${available < 0 ? 'warn' : 'cyan'}">排熱 ${stats.heat} kW ・ ${available < 0 ? -available + ' kW不足' : '余り ' + available + ' kW'}</span></div>
 <small>種苗・運送費　通常売価の${cfg.stock}%</small>`
}
function settlementReading(g: Game) {
  if (trial || g.guide.show || dayNumber(g) < 2) return ''
  const item =
    !g.lab.feed || !g.lab.clean
      ? ['automation', '毎日のお世話を自動化する方法']
      : dayNumber(g) % 2 === 0
        ? ['contracts', '利益が残る契約の選び方']
        : ['records', '完済を早めた2つの経営例']
  return `<a class="reading" href="./guide/${item[0]}.html?from=game" target="_blank" rel="noopener noreferrer">経営ガイド　${item[1]}　↗</a><div id="settlementEnd"></div>`
}
function daily(g: Game): Panel {
  const d = g.day
  const profit = netProfit(d)
  const signed = (n: number) => (n < 0 ? '−' : '+') + yen(Math.abs(n))
  const rush = rushOffer(g)
  const target = species[rush.id]
  const deal = (plan: 'cloud' | 'farm' | 'rush', headline: string, details: string) => {
    const name = contracts[plan].name
    const insufficient = plan === 'rush' && g.money < rush.deposit
    return `<section class="deal ${plan}"><h3>${icon(plan === 'cloud' ? 'rack' : plan === 'farm' ? 'tank' : 'present')}${name}</h3><b>${headline}</b>
 ${details}
 ${projections(g, plan)}
 ${insufficient ? '<button class="btn" disabled>あと' + yen(rush.deposit - g.money) + '必要</button>' : btn('plan:' + plan, name + 'で営業開始', plan === 'cloud' ? 'purple' : plan === 'farm' ? 'primary' : 'orange')}</section>`
  }
  return {
    title: 'DAY ' + dayNumber(g) + (d.closed ? '　決算と次の契約' : '　営業プラン'),
    logo: 'stats',
    wide: d.closed,
    body: `
 <div class="balance">
 <div class="split"><b>${contracts[d.plan].name}</b><small>${d.closed ? '営業終了 ・ 時間停止中' : '残り ' + secondsLeft(g) + '秒'}</small></div>
 ${pair('営業利益', signed(profit), profit < 0 ? 'warn' : 'mint')}
 <details ${d.closed ? '' : 'open'}><summary>売上と経費の内訳</summary>
 ${d.carried ? pair('更新前の売上', yen(d.carried)) : ''}
 ${pair('サーバー利用料', yen(d.fees))}
 ${pair('出荷額', yen(d.sales))}
 ${pair('電気代', '−' + yen(d.power))}
 ${pair('種苗・運送費', '−' + yen(d.stock))}
 ${pair('餌・ろ過', '−' + yen(d.care))}
 ${d.deposit ? pair('特急便の保証金', '−' + yen(d.deposit)) + pair('特急便の入金', yen(d.contractIncome)) : ''}
 <small>建設・強化・返済・注文のお礼・達成報酬は営業利益に含みません。</small></details>
 ${
   d.target >= 0
     ? `<div class="split"><b>${species[d.target].name}　${quantity(d.delivered)} / ${quantity(d.goal)}</b><b class="gold">${d.closed ? (d.contractIncome ? '達成！ +' + yen(d.contractIncome) : '未達成・保証金没収') : d.delivered >= d.goal ? '達成！ 決算時に入金' : '決算までに出荷'}</b></div>
 ${!d.closed && d.delivered < d.goal ? btn('life:' + d.target + ':-1', 'この種を育てる水槽を選ぶ') : ''}`
     : ''
 }
 </div>
 ${
   d.closed
     ? `<div class="split"><h3>明日の契約を選ぶ</h3><b class="gold">所持金 ${yen(g.money)}</b></div>
 ${g.debt && g.money >= g.debt ? btn('debt', '所持金で完済できます！　返済へ', 'primary') : ''}
 <p>明日の買取2倍は${target.name}など。契約は3分間。営業中の変更はできません。</p>
 <div class="deal-grid">
 ${deal('cloud', 'サーバーの収入重視', '<p>高収入で安定。冷却に熱を使うので、水槽の成長が遅くなることがあります。</p>')}
 ${deal('farm', '養殖のコストを節約', '<p>利用料は控えめ。水槽にたくさん熱を送れて、出荷の手取りが増えます。</p>')}
 ${deal('rush', target.name + 'を' + quantity(rush.goal) + '出荷', `<p>水槽3基分。保証金 ${yen(rush.deposit)}を前払い。達成で${yen(rush.reward)}入金、未達なら保証金は戻りません。</p>`)}
 </div>${settlementReading(g)}`
     : `<p>開業日は1分、翌日から1日3分です。契約が終わると決算で時間が止まり、翌日の営業方針を選べます。</p>
 ${projections(g, d.plan)}
 ${btn('stats', '経営と出荷を見る')}`
 }`,
  }
}
function stats(g: Game): Panel {
  const names = species
    .slice(0, unlocked(g))
    .filter((s) => s.id % 5 === market(g))
    .map((s) => s.name)
  return {
    logo: 'stats',
    title: '経営と出荷',
    body: `
 ${pair('所持金', yen(g.money), 'gold')}
 <div class="numbers">${pair('サーバー', g.racks.length + '台')}${pair('水槽 ' + number(g.tanks.length) + '基で飼育中', quantity(population(g)), 'cyan')}
 ${pair('累計利用料', yen(g.fees), 'mint')}${pair('累計出荷額', yen(g.sales), 'mint')}
 ${pair('飼育費', yen(g.careCost))}${pair('累計出荷', quantity(g.shipped))}</div>
 ${btn('daily', g.day.closed ? '決算・次の契約' : '今日の営業利益　' + (netProfit(g.day) < 0 ? '−' : '＋') + yen(Math.abs(netProfit(g.day))), 'primary')}
 ${btn('ranking', '完済タイムランキング')}
 ${btn('debt', g.debt ? '借金 ' + yen(g.debt) + '　返済する' : '借金完済！', 'orange')}
 ${btn('orders', '宇宙からの注文' + (delivered(g) ? '　達成！' : ''))}
 <section><h3>${icon('flag')}日商チャレンジ</h3>
 ${pair('今日の売上', yen(dayRevenue(g)), 'mint')}${pair('最高日商', g.record ? yen(g.record) : '集計前', 'gold')}
 ${rival ? pair('挑戦相手の記録', yen(rival) + (g.record > rival ? '　達成！' : ''), 'cyan') : ''}
 <small>ゲーム内の1日で得た利用料と出荷額の合計です。シェアした相手もこの記録に挑戦できます。</small>
 ${g.record ? btn('share', '最高日商をシェア') : ''}</section>
 <section><h3>${icon('coin')}本日の買取額 2倍</h3>
 <p>${names.join('、')}</p>
 ${btn('book:-1:market', '買取2倍の種を育てる')}
 <small>お世話をした日か熱ブースト中は、まれに金色の群れが出荷されてさらに5倍！</small></section>
 <h3>${g.day.closed ? '次の営業開始後、' : '集荷まであと'}${arrival(g)}秒${g.day.closed ? 'で集荷' : ''}</h3>
 ${pair('集荷待ち', quantity(g.waiting.reduce((n, v) => n + v, 0)))}
 <p>成長100%で水槽単位で収穫。トラックがまとめて回収します。次の群れは自動で飼育を開始します。</p>
 ${pair('累計収穫（水槽単位）', number(harvests(g)) + '回')}${pair('金色の群れ', number(g.gold) + '回', 'gold')}
 ${g.receipts.length ? '<h3>最近の出荷</h3>' : ''}
 ${invoiceRows(g.receipts, true)}`,
  }
}
function mixer(g: Game) {
  const row = (name: 'music' | 'effects', label: string) => {
    const enabled = g.audio[name]
    const key = name === 'music' ? 'musicVolume' : 'effectsVolume'
    const volume = g.audio[key]
    return `<div class="mix-row">
    <button class="btn ${enabled ? 'active' : ''}" data-action="channel:${name}" aria-pressed="${enabled}" aria-label="${label}を${enabled ? 'オフ' : 'オン'}">${label}　${enabled ? 'ON' : 'OFF'}</button>
    <input type="range" aria-label="${label}音量" min="0" max="100" value="${volume}" data-volume="${key}"/>
    <output id="${key}Value">${volume}%</output>
   </div>`
  }
  return `<section class="mixer">
 <div class="split"><h3>♫　Orbital Tide</h3><small id="musicStatus" role="status"></small></div>
 ${!g.sound ? btn('audio', 'すべての音を出す') : ''}
 ${row('music', 'BGM')}${row('effects', '効果音')}
 <button id="retryTrack" class="btn" data-action="retryMusic" hidden>BGMを再読み込み</button>
 </section>`
}
function story(): Panel {
  function scene(id: number, draw: (a: Art) => void) {
    const image = stamp('story' + id, 132, 87, (a) => {
      a.rect(0, 0, 132, 87, '#090e2a')
      a.diamond(66, 56, 66, '#363759')
      a.star(111, 16, 2, '#9886f6')
      a.star(22, 9, 1, '#ecb3ff')
      draw(a)
    })
    return '<img alt="" src="' + image.toDataURL() + '">'
  }
  return {
    title: 'はじまりの物語',
    logo: 'book',
    body: `
 <div class="comic">${scene(1, (a) => {
   computer(a, 54, 56, 0)
   worker(a, 35, 65, 1, true)
   a.box(82, 54, 9, 9, 32, ['#8485aa', '#5d6492', '#383d65'])
   for (let i = 0; i < 3; i++)
     a.path([95, 45 - i * 6, 101, 42 - i * 6, 107, 44 - i * 6, 113, 41 - i * 6], '#ff9149', 2)
 })}<div><h3>01　熱風の使い道</h3><p>部屋のPC、今日も熱いな。毎日こんなに熱を捨ててるの、もったいなくない？</p></div></div>
 <div class="comic">${scene(2, (a) => {
   a.c.scale(0.8, 0.8)
   tank(a, 84, 89, { id: 0, level: 1, progress: 0.8, species: 0, food: 100, water: 100 }, 0, 1, false)
   worker(a, 40, 80, 0, true)
 })}<div><h3>02　最初の一匹</h3><p>試しに小さな水槽を温めたら、エビがすくすく育った。サーバーを並べたら、もっと育つのでは……？</p></div></div>
 <div class="comic">${scene(3, (a) => {
   a.c.scale(0.7, 0.7)
   rack(a, 55, 88, { level: 1, id: 0 }, 1, false)
   truck(a, 117, 95, 1, 0)
 })}<div><h3>03　借金、300億円。</h3><p>勢いで宇宙にデータセンターを建てちゃった。謎の結晶で排熱を集めて、利用料とエビの売上で返すぞ！</p></div></div>
 ${btn('close', '経営に戻る', 'primary')}`,
  }
}
function orders(g: Game): Panel {
  const id = g.order.id
  if (id < 0) {
    const choices = offers(g)
    return {
      title: '宇宙からの注文',
      logo: 'present',
      body: `
    <div class="split"><b>達成 ${g.order.completed} 件</b><small>期限なし ・ 同時に1件</small></div>
    <p>注文を受けた後の出荷が自動で数えられます。通常の売上に加えて、お礼がもらえます。</p>
    ${
      choices.length
        ? choices
            .map((i) => {
              const s = species[i],
                growing = g.tanks.filter((t) => t.species === i).length
              return `<div class="offer">
      ${animal(i)}<div><small>${customer(i)}　${growing ? '飼育中' : s.dream ? '空想種' : '実在種'}</small>
       <h3>${s.name}　${quantity(orderGoal(i))}</h3><b class="gold">お礼 ${yen(orderReward(i))}</b></div>
      ${action('accept:' + i, s.name + 'の注文を受ける', '受ける', 'btn primary')}
     </div>`
            })
            .join('')
        : '<p class="gold">水槽4基分の出荷か、開業ガイドの達成で注文が届きます。</p>'
    }`,
    }
  }
  const s = species[id],
    done = delivered(g),
    tanks = g.tanks.filter((t) => t.species === id)
  return {
    title: done ? '注文達成！' : '注文の進み具合',
    logo: 'present',
    body: `
   <div class="animalInfo">${animal(id)}<div><small>${customer(id)}からの注文</small><h3>${s.name}</h3><p>${s.note}</p></div></div>
   ${pair('出荷済み / 注文数', quantity(Math.min(g.order.count, orderGoal(id))) + ' / ' + quantity(orderGoal(id)), 'mint')}
   ${track((100 * g.order.count) / orderGoal(id))}
   ${pair('お礼', '+' + yen(orderReward(id)), 'gold')}
   ${
     done
       ? btn('collectOrder', 'お礼を受け取る', 'primary')
       : `
    <p>${tanks.length ? tanks.length + '基で飼育中。次に育った分もトラックが自動で集めます。' : 'まだ飼育していません。育てる水槽を選びましょう。必要な熱は ' + s.heat + ' kWです。'}</p>
    ${tanks.length ? btn('find:tank:' + tanks[0].id, '飼育中の水槽へ', 'primary') : ''}
    ${tanks.length < g.tanks.length ? btn('life:' + id + ':-1', '育てる水槽を選ぶ', tanks.length ? '' : 'primary') : ''}
    ${btn('cancelAsk', '別の注文に変更', 'subtle')}`
   }`,
  }
}
export function view(g: Game, key: string): Panel {
  const [name, a, b] = key.split(':')
  switch (name) {
    case 'online':
      return onlineView(g)
    case 'withdrawAsk':
      return {
        title: '記録を取り下げますか？',
        logo: 'trophy',
        body:
          '<p>このブラウザで公開した記録を削除します。自分の記録やセーブは残ります。</p>' +
          group(btn('back', '戻る'), btn('withdraw', '取り下げる', 'orange')),
      }
    case 'ranking':
    case 'finish':
      return ranking(g, name)
    case 'lab':
      return labPanel(g)
    case 'daily':
      return daily(g)
    case 'orders':
      return orders(g)
    case 'cancelAsk':
      return {
        title: '注文を変更しますか？',
        logo: 'present',
        body:
          '<p>今の注文の進み具合だけが消えます。水槽の生き物、出荷額、図鑑はそのままです。</p>' +
          group(btn('back', 'やめる'), btn('cancelOrder', '変更する', 'orange')),
      }
    case 'invoice': {
      const r = g.guide.receipt!
      const wins = readyQuests(g)
      const bonus = wins.reduce((n, w) => n + w.reward, 0)
      return {
        logo: 'coin',
        title: '開業ガイド達成！',
        body: `
        <div class="invoice">
         <div class="split"><b>出荷明細 ・ ${quantity(r.count)}</b><small>DAY ${Math.ceil(r.time / 60)}</small></div>
         ${invoiceRows(r.rows)}
         ${pair('出荷額', yen(r.value))}
         ${pair('種苗・運送費', '−' + yen(r.cost))}
         ${pair('出荷の手取り', '+' + yen(r.value - r.cost), 'mint')}
        </div>
        ${wins.length ? `<details class="grant"><summary>達成報酬 ${wins.length}件　+${yen(bonus)}</summary>${wins.map((w) => pair(w.name, yen(w.reward))).join('')}</details>` : ''}
        <h3 class="gold">${icon('present')} 開業祝いの1億円、どう使う？</h3>
        <p>${g.debt ? '60億円返すごとに利用料が上がります。増築なら、養殖場1区画が' + yen(price(g, 'farm')) + 'です。' : '借金はすでに完済！ お祝いはすべて手元に残ります。'}</p>
        ${g.debt ? btn('settle:pay', g.debt >= OKU ? '1億円を返済' : '残りを完済して差額を受け取る', 'orange') : ''}
        ${btn('settle:keep', '1億円を設備資金にする', 'primary')}
        <small>達成報酬は自動入金。「飼育」の自動化ラボで4pt使うと、給餌とろ過をロボに任せられます。</small>`,
      }
    }
    case 'recap':
      return {
        logo: 'book',
        title: '開業ガイドのおさらい',
        body: `
      <h3>${icon('rack')}1　サーバーを建てる</h3><p>利用料が入り、排熱も増えます。建設場所は＋で選べます。</p>
      <h3>${icon('tank')}2　水槽を増やす</h3><p>排熱は自動で水槽へ。熱が足りなければ「熱転送」で好きな水槽を優先できます。</p>
      <h3>${icon('care')}3　餌と水のお世話</h3><p>飼育で餌やりとろ過。出荷で4pt集まったら、自動化ラボのお世話セットを使いましょう。</p>
      <h3>${icon('stats')}4　トラックで出荷</h3><p>成長が100%になると水槽単位で収穫し、定期便のトラックが自動回収。「経営」で売上を見て返済できます。</p>
      ${btn('book', '図鑑で生き物を選ぶ', 'primary')}`,
      }
    case 'story':
      return story()
    case 'book':
      return picker(g, a === undefined ? -1 : Number(a), b || 'all')
    case 'checkGroup':
      return checkGroup(g, Number(a))
    case 'life':
      return speciesView(g, Number(a), Number(b))
    case 'unit':
      return equipment(g, a as Kind, Number(b))
    case 'expand':
      return expansion(g)
    case 'stats':
      return stats(g)
    case 'debt':
      return finance(g)
    case 'heat':
      return thermal(g)
    case 'care':
      return husbandry(g)
    case 'mission': {
      const q = quest(g)
      const links = [
        'rack',
        'tank',
        'care',
        'stats',
        'heat',
        'dream',
        'expand',
        'expand',
        'debt',
        'book',
        'stats',
        'rack',
        'debt',
        'book',
      ]
      const hints = [
        '下のサーバーを選び、紫の＋に設置。利用料と排熱が増えます。',
        '水槽を増やすとクルマエビの飼育が始まります。水槽を押すと他の種に入れ替えられます。',
        '飼育から一括給餌・ろ過を選ぶか、水槽を押して1基ずつお世話できます。',
        '水槽のゲージが満タンになると、トラックが自動で回収します。',
        '余った熱をためて100%になったら、熱ブーストを発動！',
        '図鑑の「空想種」から流星エビなどを選び、入れ替える水槽を指定しましょう。',
        '「フロアを追加」で上に増築。画面左の▲▼で建てる階を選べます。',
        '「養殖場を拡張」で、水槽を置ける区画が4マス増えます。建設費は別に必要です。',
        '電気代と出荷原価を差し引いた入金の30%を自動返済できます。手元の資金でも返済できます。',
        '図鑑で「育成可能」を選び、未出荷の種を水槽に入れましょう。出荷すると登録されます。',
        '出荷した群れがまれに金色になります。たくさん育てて当たりを待ちましょう。',
        '新しいフロアを増築し、空きマスにサーバーを建てましょう。',
        '返済を進めると利用料がアップ。自動返済と一括返済も使えます。',
        '水槽単位の収穫回数で新しい種が増えます。未出荷の種を優先して育てましょう。',
      ]
      return {
        logo: 'flag',
        title: 'ミッション ' + (g.stage + 1),
        body: `
   <h3>${q.name}</h3><p>${hints[g.stage] || '達成したらミッションから報酬を受け取れます。'}</p>
   ${track((100 * q.current) / q.goal)}${pair('進み具合', (g.stage === 8 || g.stage === 11 ? yen(q.current) : number(q.current)) + ' / ' + (g.stage === 8 || g.stage === 11 ? yen(q.goal) : number(q.goal)))}${pair('報酬', '+' + yen(q.reward), 'gold')}
   ${btn('jump:' + (links[g.stage] || 'stats'), g.stage === 5 ? '空想種を選ぶ' : 'やってみる', 'primary')}`,
      }
    }
    case 'share':
      return {
        logo: 'camera',
        title: '養殖場をシェア',
        wide: true,
        body: `
 <div id="photo"></div><p class="copy">${postText(g)}</p>
 <div class="actions">${btn('download', '画像を保存')}<a data-share-x class="btn primary" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(postText(g))}&url=${encodeURIComponent(xInvite(g))}" target="_blank" rel="noopener noreferrer">𝕏 に投稿</a></div>
 <div class="actions">${btn('copy', '投稿文とURLをコピー')}${btn('copyImage', '画像をコピー')}</div>
 <div id="nativeShare"></div>
 ${g.record ? '<small>リンクを開くと、あなたの最高日商 ' + yen(g.record) + ' に挑戦できます。</small>' : ''}
 <small>Xの投稿画面で保存した画像を添付してください。自動投稿はしません。</small>`,
      }
    case 'reset':
      return {
        logo: 'settings',
        title: '最初からやり直す',
        body:
          '<p>このブラウザの進行状況をすべて消します。必要なら先に設定から保存データを書き出してください。</p>' +
          group(btn('back', 'やめる'), btn('resetNow', '初期化する', 'orange')),
      }
    default:
      return {
        logo: 'settings',
        title: '設定と遊び方',
        body: `
  ${mixer(g)}
  ${g.guide.paid ? btn('recap', '開業ガイドをおさらい') : btn('resumeGuide', g.guide.show ? '開業ガイドに戻る' : '開業ガイドを再開', 'primary')}
  ${btn('story', 'はじまりの物語')}
  <h3>熱で育てて、借金を返そう</h3>
  <p>サーバーの利用料は自動で入金。排熱で育った生き物はトラックが自動出荷します。餌ときれいな水で成長を早めましょう。1水槽は種類ごとに1万〜10万匹。成長100%で出荷し、1水槽分につき収穫1回として記録します。水槽の「!」はお世話の合図です。</p>
  <p>出荷すると図鑑に登録。日替わりの高値の生き物は「経営」でチェック。完済後も増築を続けられます。</p>
  <p>電気代、種苗・運送費、餌とろ過の費用がかかります。満腹度0%か水質30%未満の水槽は成長が止まります。開業日は1分、翌日から3分。左下の決算から次の契約を選んでください。</p>
  <h3>自動化とクリア目安</h3><p>飼育の「自動化ラボ」で給餌とろ過をロボにお任せ。初めてなら約1〜2時間、慣れたら約30分が目安です。図鑑の「本日の買取2倍」と設備強化を活用しましょう。倍速も選べます。</p>
 <h3>操作</h3>
  <p>施設を押して強化・飼育。ドラッグで移動、ピンチやホイールで拡大縮小。スペースで一時停止、矢印キーで移動、Rで回転、Escで戻ります。</p>
  ${btn('continuous', '連続建設　' + (g.continuous ? 'ON' : 'OFF'), g.continuous ? 'active' : '')}
  <h3>セーブデータ</h3><p>このブラウザに自動保存します。別の端末に移すときはファイルを使えます。画面を離れている間、時間は進みません。</p>
  ${group(btn('export', '書き出す'), btn('import', '読み込む'))}
  <input hidden type="file" accept=".json,application/json" id="file">
  ${btn('reset', '最初からやり直す', 'subtle')}
  <nav class="manual-links" aria-label="ゲームの情報">
   <a href="./guide/?from=game" target="_blank" rel="noopener noreferrer">宇宙養殖ガイド ↗</a>
   <a href="./guide/privacy.html?from=game" target="_blank" rel="noopener noreferrer">プライバシーと広告 ↗</a>
   <a href="./guide/privacy.html?from=game#analysis" target="_blank" rel="noopener noreferrer">アクセス解析の設定 ↗</a>
  </nav>
  <small>エビデータセンター　v1.2　温度や成長時間はゲーム内の設定です。</small>`,
      }
  }
}
