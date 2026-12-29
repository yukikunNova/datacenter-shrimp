import { balance, points, canStudy } from './research.ts'
import { isQuiet } from './audio.ts'
import { orderGoal, delivered } from './orders.ts'
import { updateGuide, buildEffect, heatFix } from './guide.ts'
import { yen, compactYen } from './money.ts'
export { yen } from './money.ts'
import { species, quantity } from './species.ts'
import { icon, animal, url } from './icons.ts'
import {
  type Game,
  contracts,
  dayNumber,
  cadence,
  secondsLeft,
  durationFor,
  harvests,
  summary,
  quest,
  readyQuests,
  price,
  capacity,
  unlocked,
} from './game.ts'
import { type World } from './world.ts'

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const number = (n: number) => n.toLocaleString('ja-JP')
export const short = (n: number) =>
  n >= 1e12
    ? (n / 1e12).toFixed(1) + '兆'
    : n >= 1e8
      ? (n / 1e8).toFixed(1) + '億'
      : n >= 1e6
        ? Math.floor(n / 1e4) + '万'
        : number(n)
export const tools = [
  ['rack', 'サーバー'],
  ['tank', '水槽'],
  ['expand', '増築'],
  ['care', '飼育'],
  ['heat', '熱転送'],
  ['book', '図鑑'],
  ['stats', '経営'],
]
export const action = (key: string, title: string, body: string, style = '') =>
  `<button data-action="${key}" aria-label="${title}" title="${title}" class="${style}">${body}</button>`
const symbol = (name: string, label: string, cls = '') => action(name, label, icon(name), cls)
export function layout() {
  $('hud').innerHTML = `
 <div class="top">
 <button data-action="story" class="brand" aria-label="はじまりの物語" title="はじまりの物語">
 ${animal(0)}<span><strong><em>エビ</em>データセンター</strong><small>SHRIMP DATA CENTER</small></span></button>
 <div class="resources panel">
 <button data-action="stats" class="money">${icon('coin')}<span>所持金 <small id="rate"></small><b id="money"></b></span></button>
 <button data-action="heat" class="watts">${icon('heat')}<span>排熱 <small>使用/発生</small><b id="heat"></b></span></button>
 <button data-action="debt" class="debt">${icon('debt')}<span><span id="debtLabel">借金残高</span><b id="debt"></b></span></button>
 </div>
 <div class="options">
 ${action('share', 'シェア', '<span class="xlogo">𝕏</span><span>シェア</span>', 'xshare panel')}
 ${symbol('audio', 'すべての音を消す', 'panel')}
 ${symbol('settings', '設定', 'panel')}
 </div></div>
 <section id="guide" class="panel" aria-label="開業ガイド" hidden></section>
 <button class="mission panel" id="mission" data-action="mission">
 <span class="mission-head">${icon('flag')}ミッション <small id="reward"></small></span>
 <span id="goal"></span><span class="track"><i id="quest-bar"></i></span>
 </button>
 <button class="panel" data-action="orders" id="order" aria-label="宇宙からの注文" hidden></button>
 <button id="labButton" aria-label="自動化ラボ" class="storyLink" data-action="lab" hidden>${icon('robot')}<span id="labName"></span><span id="labSmall"></span></button>
 <button class="storyLink" id="storyLink" data-action="story">${icon('book')} はじまりの物語　›</button>
 <div class="camera panel">
 ${symbol('plus', '拡大')}${symbol('minus', '縮小')}${symbol('rotate', '視点を回転')}${symbol('center', '中央に戻す')}
 </div>
 <div id="floors" class="panel"></div>
 <div class="clock" id="clock">
 <strong><button data-action="daily" aria-label="営業プラン" title="営業プラン">${icon('sun')}<span id="day"></span><small id="remaining"></small></button>${action('ranking', 'ランキング', icon('trophy'), 'trophy panel')}</strong>
 <button id="settlement" class="panel" hidden data-action="daily">決算・次の契約</button>
 <div class="speeds panel">
 ${action('pause', '一時停止', '<i class="pause"></i>')}
 ${[1, 2, 5].map((n) => action('speed:' + n, n + '倍速', '×' + n)).join('')}
 </div></div>
 <div class="toolbar panel">${tools.map(([k, label]) => action(k, label, icon(k) + '<span>' + label + '</span>', 'tool')).join('')}</div>
 <button id="boost" data-action="boost" class="boost panel">
 ${icon('boost')}<span><span>熱ブースト <b id="charge"></b></span><span class="track"><i id="gauge"></i></span></span></button>
 <div id="placing" hidden></div>
 <button data-action="daily" id="rushInfo" class="panel" hidden></button>
 <div id="notice" role="status"></div>
 <div id="profit"></div>
 <div id="saveError" hidden>保存できません。設定からデータを書き出してください。</div>
 <dialog id="dialog" class="panel" aria-labelledby="heading"></dialog>
 `
}
export function updateCountdown(g: Game, sub: number) {
  const left = secondsLeft(g, sub)
  const value = g.day.closed
    ? '終了'
    : left >= 60
      ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
      : left + '秒'
  if ($('remaining').textContent !== value) $('remaining').textContent = value
}
export function updateHUD(g: Game, world: World) {
  const h = summary(g),
    q = quest(g)
  updateGuide(g, world)
  const lab = $('labButton')
  lab.hidden = g.guide.show || points(g) < 1
  if (!lab.hidden) {
    $('storyLink').hidden = true
    const pt = balance(g)
    $('labName').textContent =
      (!g.lab.feed && !g.lab.clean ? 'お世話を自動化' : '自動化ラボ') + '　' + number(pt) + 'pt'
    $('labSmall').textContent = '自動化 ' + (pt < 10000 ? pt + 'pt' : 'ラボ')
    lab.classList.toggle('available', canStudy(g))
  }
  const order = $('order')
  const { id, count } = g.order
  order.hidden = g.guide.show || (!g.guide.paid && harvests(g) < 4)
  if (!order.hidden) {
    const filled = delivered(g)
    const signature = id + '-' + count
    if (order.dataset.key !== signature) {
      order.dataset.key = signature
      order.classList.toggle('ready', filled)
      order.innerHTML =
        (id < 0 ? icon('present') : animal(id)) +
        '<span><b>' +
        (id < 0 ? '注文が届いた！' : filled ? '注文達成！' : '特別注文') +
        '</b><small>' +
        (id < 0
          ? '3件を見る'
          : filled
            ? 'お礼を受け取る'
            : quantity(count) + ' / ' + quantity(orderGoal(id))) +
        '</small></span>'
    }
  }
  const wins = readyQuests(g)
  $('money').textContent = compactYen(g.money) + '円'
  $('money').title = yen(g.money)
  $('rate').textContent = g.day.closed
    ? '決算待ち'
    : '+' + compactYen(h.net) + (cadence(g) === 1 ? '/秒' : '/3秒')
  $('heat').innerHTML = `<em>${short(h.used)}</em><small> / </small>${short(h.heat)}<small> kW</small>`
  $('heat').classList.toggle('warning', h.free < 0)
  const canFinish = g.debt > 0 && g.money >= g.debt
  $('debtLabel').textContent = canFinish ? '完済できる！' : '借金残高'
  $('debtLabel').classList.toggle('mint', canFinish)
  $('debt').textContent = g.debt ? compactYen(g.debt) + '円' : '完済！'
  $('day').textContent = 'DAY ' + String(dayNumber(g)).padStart(2, '0')
  updateCountdown(g, 0)
  $('settlement').hidden = !g.day.closed
  $('clock').classList.toggle('ended', g.day.closed)
  $('clock').querySelector<HTMLElement>('.speeds')!.hidden = g.day.closed
  const d = g.day
  $('rushInfo').hidden = d.target < 0 || d.closed || !!world.mode
  if (!$('rushInfo').hidden) {
    $('rushInfo').textContent =
      '特急便　' +
      species[d.target].name +
      '　' +
      (d.delivered >= d.goal ? '達成！' : quantity(d.delivered) + ' / ' + quantity(d.goal))
  }
  $('clock').title = contracts[d.plan].name
  $('money').title = yen(g.money) + ' ・ 電気代を引いたサーバー収入 +' + yen(h.net) + '/' + cadence(g) + '秒'
  $('goal').textContent = q.ready
    ? wins.length > 1
      ? wins.length + '件の報酬を受け取る'
      : '報酬を受け取る'
    : g.stage === 3
      ? 'あと' + (q.goal - q.current) + '回収穫しよう'
      : q.name
  $('mission').title = q.ready ? wins.map((w) => w.name).join('・') + ' 達成' : q.name
  $('reward').textContent =
    '+' + compactYen(q.ready ? wins.reduce((n, w) => n + w.reward, 0) : q.reward) + '円'
  $('mission').classList.toggle('ready', q.ready)
  $('mission').setAttribute('aria-label', q.ready ? '報酬を受け取る' : q.name)
  $('quest-bar').style.width = (100 * q.current) / q.goal + '%'
  const charge = g.boost ? durationFor(g, g.boost) + '秒' : Math.floor(g.charge) + '%'
  $('charge').textContent = charge
  $('boost').classList.toggle('charged', g.charge >= 100 || g.boost > 0)
  $('gauge').style.width = (g.boost ? (g.boost / 15) * 100 : g.charge) + '%'
  const button = (key: string) =>
    document.querySelector<HTMLButtonElement>(
      '#hud :is(.options,.speeds,.toolbar) [data-action="' + key + '"]',
    )!
  const sound = button('audio')
  sound.title = isQuiet(g) ? 'すべての音を出す' : 'すべての音を消す'
  sound.setAttribute('aria-label', sound.title)
  sound.querySelector('img')!.src = url(isQuiet(g) ? 'mute' : 'audio')
  const pause = button('pause')
  pause.title = g.paused && !world.express ? '再生' : '一時停止'
  pause.setAttribute('aria-label', pause.title)
  pause.classList.toggle('paused', g.paused && !world.express)
  for (const n of [1, 2, 5])
    button('speed:' + n).setAttribute(
      'aria-pressed',
      String(world.express ? n === 5 : g.speed === n && !g.paused),
    )
  for (const kind of ['tank', 'rack'] as const) button(kind).classList.toggle('selected', world.mode === kind)
  button('care').classList.toggle(
    'dot',
    g.tanks.some((t) => t.water < 45 || t.food < 20),
  )
  button('book').title = '図鑑　' + unlocked(g) + '種を飼育可能'
  button('heat').classList.toggle('dot', h.free < 0)
  $('placing').hidden = !world.mode
  if (world.mode) {
    const k = world.mode
    const count = k === 'rack' ? g.racks.length : g.tanks.length
    const cost = price(g, k)
    const full = count >= capacity(g, k)
    const label = k === 'rack' ? 'サーバー' : 'エビ' + quantity(species[0].batchSize)
    const name = full ? '増築する' : world.pin !== undefined ? 'ここに建設' : 'おまかせ建設'
    const reason = full ? '空きなし' : cost > g.money ? 'あと ' + yen(cost - g.money) : buildEffect(g, k)
    const low = k === 'tank' && h.free < species[0].heat && !full && cost <= g.money
    const hint =
      cost > g.money && g.paused && !g.guide.show
        ? action('pause', '時間を動かす', reason + '　再生 ›', 'heat-suggestion')
        : low
          ? action(heatFix(g).key, heatFix(g).label, reason + ' ›', 'heat-suggestion')
          : '<small>' + reason + '</small>'
    const content = `<div class="place panel"><span><b>${label}　${yen(cost)}</b>${hint}</span>
   ${action(full ? 'expand' : 'quick', name, name, 'primary')}${action('cancel', '建設をやめる', '×', 'close')}</div>`
    if ($('placing').dataset.key !== content) {
      $('placing').innerHTML = content
      $('placing').dataset.key = content
    }
    const quick = $('placing').querySelector<HTMLButtonElement>('[data-action="quick"]')
    if (quick) quick.disabled = cost > g.money
  }
  const floors = $('floors')
  floors.hidden = g.floors === 1
  if (g.floors > 1) {
    const text = action('up', '上の階', '▲') + '<b>' + world.floor + 'F</b>' + action('down', '下の階', '▼')
    if (floors.innerHTML !== text) floors.innerHTML = text
  }
}
