import { icon, animal, url } from './icons.ts'
import { type Game, summary, quest, price, capacity, unlocked } from './game.ts'
import { type World } from './world.ts'

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const number = (n: number) => n.toLocaleString('ja-JP')
export const yen = (n: number) => '¥' + number(n)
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
 <button data-action="heat" class="watts">${icon('heat')}<span>排熱 <small>使用 / 発生</small><b id="heat"></b></span></button>
 <button data-action="debt" class="debt">${icon('debt')}<span>借金残高<b id="debt"></b></span></button>
 </div>
 <div class="options">
 ${action('share', 'シェア', '<span class="xlogo">𝕏</span><span>シェア</span>', 'xshare panel')}
 ${symbol('audio', '効果音を切る', 'panel')}
 ${symbol('settings', '設定', 'panel')}
 </div></div>
 <button class="mission panel" id="mission" data-action="mission">
 <span class="mission-head">${icon('flag')}ミッション <small id="reward"></small></span>
 <span id="goal"></span><span class="track"><i id="quest-bar"></i></span>
 </button>
 <button class="storyLink" id="storyLink" data-action="story">${icon('book')} はじまりの物語　›</button>
 <div class="camera panel">
 ${symbol('plus', '拡大')}${symbol('minus', '縮小')}${symbol('rotate', '視点を回転')}${symbol('center', '中央に戻す')}
 </div>
 <div id="floors" class="panel"></div>
 <div class="clock">
 <strong>${icon('sun')}<span id="day"></span></strong>
 <div class="speeds panel">
 ${action('pause', '一時停止', '<i class="pause"></i>')}
 ${[1, 2, 5].map((n) => action('speed:' + n, n + '倍速', '×' + n)).join('')}
 </div></div>
 <div class="toolbar panel">${tools.map(([k, label]) => action(k, label, icon(k) + '<span>' + label + '</span>', 'tool')).join('')}</div>
 <button id="boost" data-action="boost" class="boost panel">
 ${icon('boost')}<span><span>熱ブースト <b id="charge"></b></span><span class="track"><i id="gauge"></i></span></span></button>
 <div id="placing" hidden></div>
 <div id="notice" role="status"></div>
 <div id="profit"></div>
 <div id="saveError" hidden>保存できません。設定からデータを書き出してください。</div>
 <dialog id="dialog" class="panel" aria-labelledby="heading"></dialog>
 `
}
export function updateHUD(g: Game, world: World) {
  const h = summary(g),
    q = quest(g)
  $('storyLink').hidden = g.readStory
  $('money').textContent = '¥' + short(g.money)
  $('money').title = yen(g.money)
  $('rate').textContent = '+' + short(h.rate * (g.boost ? 2 : 1)) + '/秒'
  $('heat').innerHTML = `<em>${short(h.used)}</em><small> / </small>${short(h.heat)}<small> kW</small>`
  $('heat').classList.toggle('warning', h.free < 0)
  $('debt').textContent = g.debt ? '¥' + number(g.debt) : '完済！'
  $('day').textContent = 'DAY ' + String(Math.floor(g.time / 60) + 1).padStart(2, '0')
  $('goal').textContent = q.ready ? '報酬を受け取る' : q.name
  $('reward').textContent = '+' + yen(q.reward)
  $('mission').classList.toggle('ready', q.ready)
  $('mission').setAttribute('aria-label', q.ready ? '報酬を受け取る' : q.name)
  $('quest-bar').style.width = (100 * q.current) / q.goal + '%'
  const charge = g.boost ? g.boost + '秒' : Math.floor(g.charge) + '%'
  $('charge').textContent = charge
  $('boost').classList.toggle('charged', g.charge >= 100 || g.boost > 0)
  $('gauge').style.width = (g.boost ? (g.boost / 15) * 100 : g.charge) + '%'
  const button = (key: string) =>
    document.querySelector<HTMLButtonElement>('#hud [data-action="' + key + '"]')!
  const sound = button('audio')
  sound.title = g.sound ? '効果音を切る' : '効果音を入れる'
  sound.setAttribute('aria-label', sound.title)
  sound.querySelector('img')!.src = url(g.sound ? 'audio' : 'mute')
  const pause = button('pause')
  pause.title = g.paused ? '再生' : '一時停止'
  pause.setAttribute('aria-label', pause.title)
  pause.classList.toggle('paused', g.paused)
  for (const n of [1, 2, 5])
    button('speed:' + n).setAttribute('aria-pressed', String(g.speed === n && !g.paused))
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
    const label = k === 'rack' ? 'サーバー' : 'クルマエビの水槽'
    const name = full ? '増築する' : '空き区画に建設'
    const reason = full ? '空きなし' : cost > g.money ? 'あと ' + yen(cost - g.money) : '＋ を選択'
    const content = `<div class="place panel"><span><b>${label}　${yen(cost)}</b><small>${reason}</small></span>
   ${action(full ? 'expand' : 'quick', name, name, 'primary')}${action('cancel', '建設をやめる', '×', 'close')}</div>`
    if ($('placing').innerHTML !== content) $('placing').innerHTML = content
  }
  const floors = $('floors')
  floors.hidden = g.floors === 1
  if (g.floors > 1) {
    const text = action('up', '上の階', '▲') + '<b>' + world.floor + 'F</b>' + action('down', '下の階', '▼')
    if (floors.innerHTML !== text) floors.innerHTML = text
  }
}
