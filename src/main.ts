import { accept, collectOrder, cancelOrder, delivered } from './orders.ts'
import './style.css'
import './panels.css'
import './guide.css'
import {
  start,
  price,
  summary,
  claimReady,
  nextStep,
  settleOpening,
  income,
  repay,
  capacity,
  tick,
  burst,
  care,
  careQuote,
  improveFilter,
  buy,
  expand,
  upgrade,
  switchSpecies,
  unlocked,
  type Game,
  type Kind,
  type Extension,
} from './game.ts'
import { species } from './species.ts'
import { session, decode } from './save.ts'
import { layout, updateHUD, action, $, yen } from './hud.ts'
import { World } from './world.ts'
import { view } from './views.ts'
import { icon } from './icons.ts'
import { makeCard, postText, invite, rival } from './share.ts'
import { controls, zoom } from './input.ts'
import { point, type Target } from './projection.ts'

layout()
const canvas = $<HTMLCanvasElement>('world')
const dialog = $<HTMLDialogElement>('dialog')
const storage = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => localStorage.setItem(k, v),
}
const current = session(storage)
const { game: g, warning } = current
let conflict = false
const world = new World(canvas, g)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let now = 0,
  sub = 0,
  last = performance.now(),
  frameAt = 0,
  dirty = true
let alerts = 0,
  profitTimer = 0
let sound: AudioContext | undefined
const stack: string[] = []
const scrolls: number[] = []
function beep(effect = 'tap') {
  if (!g.sound || !window.AudioContext) return
  try {
    if (!sound && effect === 'cash') return
    sound ??= new AudioContext()
    if (sound.state === 'suspended') void sound.resume()
    const o = sound.createOscillator(),
      v = sound.createGain(),
      at = sound.currentTime
    o.type = effect === 'build' ? 'triangle' : 'sine'
    const [from, to, duration] =
      effect === 'build' ? [165, 740, 0.15] : effect === 'cash' ? [1250, 1770, 0.11] : [540, 380, 0.055]
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + duration)
    v.gain.setValueAtTime(effect === 'cash' ? 0.025 : 0.065, at)
    v.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    o.connect(v)
    v.connect(sound.destination)
    o.start(at)
    o.stop(at + duration)
  } catch {
    /* 音声に未対応の環境でもプレイ可能 */
  }
}
function handleConflict() {
  if (conflict) return
  conflict = true
  dialog.classList.remove('wide')
  dialog.innerHTML =
    '<header><h2 id="heading">別のタブで更新されました</h2></header><div class="body"><p>新しいセーブを守るため、このタブの時間と自動保存を止めました。このタブの進行を残す場合は先に書き出してください。</p><button data-action="export" class="btn">このタブのデータを書き出す</button><button data-action="reload" class="btn primary">最新のセーブで開き直す</button></div>'
  if (!dialog.open) dialog.showModal()
}
window.addEventListener('storage', () => {
  if (current.stale()) handleConflict()
})
function persist() {
  if (conflict) return
  const result = current.write()
  if (result === 'conflict') handleConflict()
  $('saveError').hidden = result !== 'unavailable'
}
function update() {
  updateHUD(g, world)
  dirty = true
}
function message(text: string) {
  if (dialog.open) {
    $('inline').textContent = text
    return
  }
  clearTimeout(alerts)
  const n = $('notice')
  n.textContent = text
  n.classList.add('show')
  alerts = window.setTimeout(() => n.classList.remove('show'), 2800)
}
function celebrate(rainbow = true) {
  if (!reduce.matches) {
    world.festivalAt = now
    world.rainbow = rainbow
  }
}
function reward(amount: number, rare = false) {
  const n = $('profit')
  n.style.left = Math.max(20, Math.min(80, (100 * world.truckPos.x) / world.w)) + '%'
  n.style.top = Math.max(30, Math.min(68, (100 * world.truckPos.y) / world.h)) + '%'
  n.innerHTML = '<span>' + (rare ? '★ ' : '') + '+' + yen(amount) + '</span>'
  if (rare) celebrate(false)
  clearTimeout(profitTimer)
  profitTimer = window.setTimeout(() => n.replaceChildren(), 2100)
  beep('cash')
}
function show(key: string, mode: 'new' | 'replace' | 'back' = 'new') {
  const wasOpen = dialog.open
  const y = wasOpen ? $('body').scrollTop : 0
  if (mode === 'new') {
    if (wasOpen) scrolls.push(y)
    stack.push(key)
  } else stack[stack.length - 1] = key
  if (key === 'story') g.readStory = true
  const panel = view(g, key)
  dialog.classList.toggle('wide', !!panel.wide)
  dialog.innerHTML = `<header>${stack.length > 1 ? action('back', '戻る', '←', 'back') : icon(panel.logo)}<h2 id="heading">${panel.title}</h2><small>Ⅱ 停止中</small>${action('close', '閉じる', '×', 'close')}</header><div id="inline" role="status"></div><div class="body" id="body">${panel.body}</div>`
  if (!wasOpen) dialog.showModal()
  if (key === 'share') {
    const photo = makeCard(world)
    $('photo').append(photo)
    if (!window.ClipboardItem || !navigator.clipboard?.write)
      dialog.querySelector<HTMLElement>('[data-action="copyImage"]')!.hidden = true
    if (!navigator.clipboard?.writeText)
      dialog.querySelector<HTMLElement>('[data-action="copy"]')!.hidden = true
    if (navigator.canShare?.({ files: [new File([''], 'shrimp.png', { type: 'image/png' })] })) {
      const payload = photo.toDataURL().split(',')[1]
      const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
      const file = new File([bytes], 'shrimp.png', { type: 'image/png' })
      $('nativeShare').innerHTML = '<button class="btn" style="width:100%">画像と投稿文を共有</button>'
      $('nativeShare').querySelector('button')!.onclick = () => {
        navigator.share({ files: [file], text: postText(g) + '\n' + invite(g) }).catch((e) => {
          if (e.name !== 'AbortError') message('画像を保存して共有してください')
        })
      }
    }
  }
  $('body').scrollTop = mode === 'replace' ? y : mode === 'back' ? (scrolls.pop() ?? 0) : 0
  if (key === 'settings') $<HTMLInputElement>('file').onchange = importFile
  dirty = true
}
function refresh(text = '') {
  show(stack.at(-1)!, 'replace')
  if (text) message(text)
}
function close() {
  if (conflict) return
  if (dialog.open) dialog.close()
  stack.length = scrolls.length = 0
  last = performance.now()
}
function back() {
  if (stack.length <= 1) {
    close()
    return
  }
  stack.pop()
  show(stack.at(-1)!, 'back')
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  if (!conflict) back()
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close()
  }
})
function download(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
}
function replaceGame(state: Game) {
  Object.assign(g, state)
  close()
  world.floor = 1
  world.pin = undefined
  world.express = false
  world.view = 0
  world.mode = undefined
  world.events = []
  world.home()
  sub = now = 0
  update()
  persist()
}
async function importFile() {
  const file = $<HTMLInputElement>('file').files?.[0]
  if (!file) return
  try {
    const state = decode(await file.text())
    if (!state) {
      message('このファイルは読み込めません。現在のデータはそのままです。')
      return
    }
    if (window.confirm('保存データを読み込みますか？ 現在の進行を上書きします。')) {
      replaceGame(state)
      message('セーブデータを読み込みました')
    }
  } catch {
    message('ファイルを開けませんでした')
  }
}
function goTo(kind: Kind, id: number) {
  const p = point(kind, id)
  world.floor = kind === 'rack' ? Math.floor(id / 6) + 1 : 1
  world.resize()
  world.focus(p.x, p.z, p.h)
}
function firstFree(kind: Kind) {
  const units = kind === 'rack' ? g.racks : g.tanks
  const used = new Set(units.map((u) => u.id))
  const total = capacity(g, kind)
  const closest = world.targets.filter(
    (t) =>
      t.kind === kind &&
      t.empty &&
      !used.has(t.id) &&
      (kind === 'tank' || Math.floor(t.id / 6) === world.floor - 1),
  )
  if (closest.length) {
    const distance = (pt: Target) => Math.hypot(pt.x - world.origin.x, pt.y - world.origin.y)
    return closest.sort((a, b) => distance(a) - distance(b))[0].id
  }
  const begin = kind === 'rack' ? (world.floor - 1) * 6 : 0
  for (let i = 0; i < total; i++) {
    const id = (i + begin) % total
    if (!used.has(id)) return id
  }
  return -1
}
function place(kind: Kind, id: number) {
  if (!buy(g, kind, id)) {
    message(g.money < price(g, kind) ? '所持金が足りません' : 'この区画には置けません')
    return
  }
  if (
    !world.targets.some(
      (t) =>
        t.kind === kind && t.id === id && t.x > 24 && t.x < world.w - 24 && t.y > 105 && t.y < world.h - 50,
    )
  )
    goTo(kind, id)
  world.effect(kind, id, 'build')
  world.mode = g.continuous && firstFree(kind) >= 0 ? kind : undefined
  beep('build')
  message(
    kind === 'rack'
      ? '利用料 +' + yen(income(g, { id, level: 1 }) * (g.boost ? 2 : 1)) + '/秒　排熱 +10 kW'
      : summary(g).free < 0
        ? '水槽完成！ 排熱が足りないので「熱転送」を確認'
        : 'クルマエビを飼育開始！ 水槽を押してお世話',
  )
}
function select(t: Target) {
  if (t.kind === 'story') {
    act('story')
    return
  }
  if (t.kind === 'core') {
    act('heat')
    return
  }
  if (t.kind === 'depot') {
    act('stats')
    return
  }
  if (t.empty) {
    if (world.mode !== t.kind || world.pin !== undefined) act('pin:' + t.kind + ':' + t.id)
    else act('place:' + t.kind + ':' + t.id)
  } else act('unit:' + t.kind + ':' + t.id)
}
function act(key: string) {
  if (conflict) {
    if (key === 'reload') location.reload()
    if (key !== 'export') return
  }
  beep()
  const [cmd, a, b] = key.split(':')
  const n = Number(a),
    id = Number(b)
  if (!['plus', 'minus', 'quick', 'pin', 'audio', 'pause', 'speed'].includes(cmd)) world.pin = undefined
  switch (cmd) {
    case 'accept':
      if (accept(g, n)) {
        refresh('注文を受けました！')
        beep('build')
      }
      break
    case 'collectOrder': {
      const total = collectOrder(g)
      if (total) {
        close()
        celebrate()
        message('注文達成！ お礼 +' + yen(total))
      }
      break
    }
    case 'cancelOrder':
      if (cancelOrder(g)) {
        close()
        show('orders')
      }
      break
    case 'pin':
      world.pin = id
      world.mode = a as Kind
      break
    case 'skipGuide':
      g.guide.show = false
      world.express = false
      world.mode = undefined
      message('設定からガイドを再開できます')
      break
    case 'resumeGuide':
      g.guide.show = true
      close()
      break
    case 'express':
      if (nextStep(g) === 'ship') {
        world.express = true
        last = performance.now()
      }
      break
    case 'stopExpress':
      world.express = false
      break
    case 'settle': {
      if (settleOpening(g, a === 'pay')) {
        const wins = claimReady(g)
        close()
        const suffix = wins.length ? '　報酬 +' + yen(wins.reduce((n, w) => n + w.reward, 0)) : ''
        message(
          (a === 'pay' ? (g.debt ? '返済成功！ 残り' + yen(g.debt) : '借金完済！') : '設備資金 +1億円') +
            suffix,
        )
        world.express = false
        celebrate()
        beep('build')
      }
      break
    }
    case 'pause':
      g.paused = world.express || !g.paused
      world.express = false
      last = performance.now()
      break
    case 'speed':
      world.express = false
      g.speed = n
      g.paused = false
      last = performance.now()
      break
    case 'plus':
    case 'minus':
      zoom(world, cmd === 'plus' ? 1.22 : 1 / 1.22)
      break
    case 'rotate':
      world.turn()
      break
    case 'center':
      world.home()
      break
    case 'up':
    case 'down': {
      const floor = world.floor + (cmd === 'up' ? 1 : -1)
      if (floor >= 1 && floor <= g.floors) {
        world.floor = floor
        world.resize()
        world.pan = { x: 0, y: 0 }
      } else message(floor < 1 ? 'ここが1階です' : '最上階です。増築で上に広げられます')
      break
    }
    case 'continuous':
      g.continuous = !g.continuous
      refresh(g.continuous ? '続けて配置できます。建設欄の × で終了します' : '1台ごとに建設を終えます')
      break
    case 'audio':
      g.sound = !g.sound
      if (g.sound) beep()
      if (dialog.open) refresh()
      break
    case 'back':
      back()
      break
    case 'close':
      close()
      break
    case 'cancel':
      world.mode = undefined
      break
    case 'rack':
    case 'tank': {
      if (world.mode === cmd) {
        world.mode = undefined
        break
      }
      const empty = firstFree(cmd)
      if (empty < 0) {
        world.mode = undefined
        show('expand')
        message('空きがありません。増築で区画を増やせます')
        break
      }
      world.mode = cmd
      if (
        !world.targets.some(
          (t) =>
            t.kind === cmd && t.empty && t.x > 30 && t.x < world.w - 30 && t.y > 90 && t.y < world.h - 100,
        )
      )
        goTo(cmd, empty)
      break
    }
    case 'place':
      place(a as Kind, id)
      break
    case 'quick':
      if (world.mode) place(world.mode, world.pin ?? firstFree(world.mode))
      world.pin = undefined
      break
    case 'jump':
      close()
      world.mode = undefined
      act(a === 'dream' ? 'book:-1:dream' : a)
      return
    case 'mission': {
      const wins = claimReady(g)
      if (wins.length) {
        const total = wins.reduce((n, w) => n + w.reward, 0)
        beep('build')
        message(
          (wins.length === 1 ? wins[0].name + ' 達成！' : wins.length + '件達成！') + '　+' + yen(total),
        )
      } else show('mission')
      break
    }
    case 'extend':
      if (expand(g, a as Extension)) {
        close()
        const floor = a === 'floor'
        world.floor = floor ? g.floors : 1
        world.home()
        if (!floor) goTo('tank', capacity(g, 'tank') - 2)
        world.mode = floor ? 'rack' : 'tank'
        message(floor ? g.floors + '階が完成！ 空き6台分' : '養殖場を拡張！ 空き4基分')
      }
      break
    case 'upgrade':
      if (upgrade(g, a as Kind, id)) {
        close()
        world.effect(a as Kind, id, 'build')
        beep('build')
        message('設備を強化しました')
      }
      break
    case 'find':
      close()
      goTo(a as Kind, id)
      world.zoom = Math.max(world.zoom, 1.4)
      world.resize()
      break
    case 'feed':
    case 'clean': {
      const target = a === undefined ? undefined : n
      const { units, cost } = careQuote(g, cmd, target)
      const meter = cmd === 'feed' ? 'food' : 'water'
      const guidedFeed = g.guide.show && cmd === 'feed' && nextStep(g) === 'feed'
      const previous = Math.floor(units.reduce((n, t) => n + t[meter], 0) / Math.max(1, units.length))
      if (care(g, cmd, target)) {
        for (const t of units) world.effect('tank', t.id, cmd)
        if (guidedFeed && nextStep(g) === 'clean') {
          refresh()
          $('body').scrollTop = 0
        } else close()
        message(
          units.length +
            '基' +
            (units.length > 1 ? ' 平均' : ' ') +
            (cmd === 'feed' ? '満腹度 ' : '水質 ') +
            previous +
            '% → 100%' +
            '　−' +
            yen(cost),
        )
      }
      break
    }
    case 'feeder':
      g.feeder = !g.feeder
      refresh(g.feeder ? '満腹度が35%になったら自動で給餌します' : '自動給餌を止めました')
      break
    case 'improve':
      if (improveFilter(g)) refresh('全水槽の循環ろ過を強化しました')
      break
    case 'priority':
      g.priority = n
      refresh(n < 0 ? '全水槽で熱を分け合います' : '水槽 ' + (n + 1) + ' を優先します')
      break
    case 'boost':
    case 'burst':
      if (burst(g)) {
        celebrate()
        close()
        beep('build')
        message('熱ブースト！ 15秒間、成長3倍・利用料2倍')
      } else show('heat')
      break
    case 'filter':
      show('book:' + a + ':' + b, 'replace')
      $('body').scrollTop = 0
      break
    case 'change':
      if (switchSpecies(g, id, n)) {
        close()
        goTo('tank', id)
        world.effect('tank', id, 'clean')
        message('水槽 ' + (id + 1) + ' で' + species[n].name + 'を飼育開始')
      }
      break
    case 'auto':
      g.auto = !g.auto
      refresh(g.auto ? '自動返済を始めました' : '自動返済を止めました')
      break
    case 'pay':
      if (repay(g, n)) {
        if (!g.debt) celebrate()
        refresh(g.debt ? yen(n) + ' 返済しました' : '借金完済！')
      }
      break
    case 'copyImage': {
      const blob = new Promise<Blob>((resolve, reject) =>
        dialog.querySelector('canvas')!.toBlob((b) => (b ? resolve(b) : reject())),
      )
      navigator.clipboard
        .write([new ClipboardItem({ 'image/png': blob })])
        .then(() => message('画像をコピーしました。リプライ欄に貼り付けられます'))
        .catch(() => message('画像を保存して添付してください'))
      break
    }
    case 'copy':
      navigator.clipboard
        ?.writeText(postText(g) + '\n' + invite(g))
        .then(() => message('投稿文をコピーしました'))
        .catch(() => message('投稿文を選択してコピーしてください'))
      break
    case 'download':
      download(
        dialog.querySelector('canvas')!.toDataURL(),
        'shrimp-day-' + (Math.floor(g.time / 60) + 1) + '.png',
      )
      break
    case 'export':
      download(
        'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(g)),
        'shrimp-save-' + g.time + '.json',
      )
      break
    case 'import':
      $('file').click()
      break
    case 'resetNow':
      replaceGame(start())
      message('新しいデータセンターを開業しました')
      break
    default:
      world.mode = undefined
      show(key)
  }
  update()
  // 配置直後の連続タップでも、次の入力には最新の当たり判定を使う。
  if (!dialog.open) {
    world.draw(now, sub)
    dirty = false
  }
  persist()
}
$('hud').addEventListener('click', (e) => {
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
  if (button && !button.disabled) act(button.dataset.action!)
})
controls(world, select, act)
function frame(at: number) {
  const dt = Math.max(0, Math.min(1, (at - last) / 1000))
  last = at
  if (!document.hidden && !dialog.open && (!g.paused || world.express)) {
    now += dt * (reduce.matches ? 0.3 : 1)
    sub += dt * (world.express ? 5 : g.speed)
    const seconds = Math.floor(sub)
    if (seconds > 0) {
      sub -= seconds
      const { debt, sales, gold, record, shipped } = g,
        open = unlocked(g)
      const awaiting = nextStep(g) === 'ship',
        wasDelivered = delivered(g)
      if (world.express) {
        for (let i = 0; i < seconds && !g.guide.receipt; i++) tick(g)
      } else tick(g, seconds)
      if (awaiting && g.guide.receipt) {
        world.express = false
        persist()
        if (g.guide.show) celebrate(false)
      }
      if (g.sales > sales) reward(g.sales - sales, g.gold > gold)
      if (g.debt === 0 && debt > 0) {
        celebrate()
        message('借金完済！ 宇宙一の養殖場を目指そう')
      } else if (!wasDelivered && delivered(g)) {
        celebrate()
        message('注文達成！ お礼を受け取ろう')
        persist()
      } else if (!shipped && g.shipped) {
        celebrate(false)
        message('初出荷！ ' + species[g.receipts[0].id].name + 'を図鑑に登録')
      } else if (rival && g.record > rival && record <= rival)
        message('挑戦成功！ 最高日商 ' + yen(g.record) + '　シェアで記念撮影')
      else if (record === 0 && g.record > 0) message('初日の日商 ' + yen(g.record) + '！ シェアで記録に挑戦')
      else if (unlocked(g) > open) message('図鑑で新しい5種が育成可能に！')
      else if (g.gold > gold) message('金色の' + species[g.receipts[0].id].name + 'を出荷！ 5倍の売上')
      update()
      if (g.time % 5 < seconds) persist()
    }
  }
  if (dirty || (!dialog.open && at - frameAt > 1000 / (reduce.matches ? 12 : 30))) {
    world.draw(now, sub)
    dirty = false
    frameAt = at
  }
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist()
  last = performance.now()
})
window.addEventListener('pagehide', persist)
if (warning) message(warning)
else if (current.source && JSON.parse(current.source).version === 1)
  message('金額を1万倍に更新。返済率と設備はそのままです')
else if (rival) message('日商 ' + yen(rival) + ' に挑戦！ 記録は「経営」で確認')
update()
world.draw(0)
requestAnimationFrame(frame)
