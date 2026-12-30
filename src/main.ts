import { names, type Research } from './research.ts'
import { refreshPublic, register, unpublish } from './online.ts'
import { loadScores, validName } from './records.ts'
import { proofOf } from './race.ts'
import { board, makeRaceLink, scores, storeFinish, trial } from './ranking.ts'
import { addScore, readRace } from './records.ts'
import { command as applyCommand } from './race.ts'
import { GameAudio, isQuiet, type Channel } from './audio.ts'
import './harvest.css'
import { orderReward, delivered } from './orders.ts'
import './style.css'
import './panels.css'
import './guide.css'
import './lab.css'
import './sponsor.css'
import campaign from './sponsor-config.json'
import { setupSponsor } from './sponsor.ts'
import {
  start,
  cadence,
  durationFor,
  switchTargets,
  type Care,
  harvestIncome,
  dayNumber,
  contracts,
  netProfit,
  price,
  summary,
  readyQuests,
  nextStep,
  income,
  capacity,
  tick,
  careQuote,
  unlocked,
  type Game,
  type Kind,
} from './game.ts'
import { species, quantity } from './species.ts'
import { session, decode } from './save.ts'
import { layout, updateHUD, updateCountdown, action, $, yen } from './hud.ts'
import { World } from './world.ts'
import { view } from './views.ts'
import { icon } from './icons.ts'
import { makeCard, postText, invite, rival } from './share.ts'
import { controls, zoom } from './input.ts'
import { point, type Target } from './projection.ts'

layout()
const canvas = $<HTMLCanvasElement>('world')
const dialog = $<HTMLDialogElement>('dialog')
const slot = trial ? 'speedrun-' : ''
const storage = {
  getItem: (k: string) => localStorage.getItem(slot + k),
  setItem: (k: string, v: string) => localStorage.setItem(slot + k, v),
}
const current = session(storage)
const { game: g, warning } = current
let conflict = false
const world = new World(canvas, g)
const syncSponsor = setupSponsor(world, trial, campaign)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
let now = 0,
  sub = 0,
  last = performance.now(),
  frameAt = 0,
  dirty = true
let alerts = 0,
  profitTimer = 0
// 解析の設定や送信先は独立したモジュールに隔離。生の操作情報は渡さない。
type Goal =
  | 'game_start'
  | 'tutorial_begin'
  | 'tutorial_complete'
  | 'tutorial_skip'
  | 'care_automated'
  | 'day_two'
  | 'first_shipment'
  | 'ranking_open'
  | 'x_share_click'
  | 'loan_repaid'
function goal(name: Goal, seconds?: number | null) {
  window.dispatchEvent(new CustomEvent('shrimp:goal', { detail: { name, seconds } }))
}
function command(game: Game, key: string) {
  const first = game.actions?.length === 0
  const guided = game.guide.show
  const automated = game.lab.feed > 0 && game.lab.clean > 0
  if (!applyCommand(game, key)) return false
  if (first) {
    goal('game_start')
    if (guided) goal('tutorial_begin')
  }
  if (key.startsWith('settle:')) goal('tutorial_complete')
  if (!automated && game.lab.feed && game.lab.clean) goal('care_automated')
  if (key.startsWith('plan:') && dayNumber(game) === 2) goal('day_two')
  return true
}
window.addEventListener('shrimp:resize', () => {
  world.resize()
  world.draw(now, sub)
})
const stack: string[] = []
const scrolls: number[] = []
function soundStatus() {
  const label = $('musicStatus')
  if (label) label.textContent = audio.status
  const retry = $('retryTrack')
  if (retry) retry.hidden = !audio.canRetry
}
const audio = new GameAudio(g, soundStatus)
const beep = audio.beep.bind(audio)
document.addEventListener(
  'pointerup',
  (e) => {
    if (
      conflict ||
      (e.target as Element).closest('#dc-choice,[data-action="audio"],[data-action^="channel:"]')
    )
      return
    audio.sync(true)
  },
  { capture: true },
)
document.addEventListener('keydown', (e) => {
  if (!conflict && !e.repeat && (e.target as Element).id !== 'dc-choice') audio.sync(true)
})
function handleConflict() {
  if (conflict) return
  conflict = true
  audio.setHidden(true)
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
  syncSponsor()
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
function reward(amount: number, count: number, rare = false) {
  const n = $('profit')
  n.style.left = Math.max(20, Math.min(80, (100 * world.truckPos.x) / world.w)) + '%'
  n.style.top = Math.max(30, Math.min(68, (100 * world.truckPos.y) / world.h)) + '%'
  n.innerHTML =
    '<span><small>' + quantity(count) + ' 出荷</small>' + (rare ? '★ ' : '') + '+' + yen(amount) + '</span>'
  if (rare) celebrate(false)
  clearTimeout(profitTimer)
  profitTimer = window.setTimeout(() => n.replaceChildren(), 2100)
  beep('cash')
}
function show(key: string, mode: 'new' | 'replace' | 'back' = 'new') {
  if (key === 'ranking' && mode === 'new') goal('ranking_open')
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
  syncSponsor()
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
  if (key === 'settings') {
    $<HTMLInputElement>('file').onchange = importFile
    soundStatus()
  }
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
  audio.sync(true)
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
  if (!command(g, 'buy:' + kind + ':' + id)) {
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
      ? '電気代引き後 +' +
          yen(income(g, { id, level: 1 }) * (g.boost ? 2 : 1) - 100000) +
          '/' +
          cadence(g) +
          '秒　排熱 +' +
          contracts[g.day.plan].heat +
          ' kW'
      : summary(g).free < 0
        ? '水槽完成！ 排熱が足りないので「熱転送」を確認'
        : 'クルマエビ5万匹を飼育開始！ 水槽を押してお世話',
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
  const hadDebt = g.debt > 0
  const [cmd, a, b] = key.split(':')
  if (!['audio', 'channel', 'retryMusic'].includes(cmd)) beep()
  const n = Number(a),
    id = Number(b)
  if (!['plus', 'minus', 'quick', 'pin', 'audio', 'pause', 'speed'].includes(cmd)) world.pin = undefined
  switch (cmd) {
    case 'online':
    case 'reloadOnline': {
      world.mode = undefined
      const result = refreshPublic()
      if (cmd === 'online') show('online')
      else refresh()
      void result.then(() => {
        if (!conflict && stack.at(-1) === 'online') refresh()
      })
      break
    }
    case 'publish': {
      const name = $<HTMLInputElement>('onlineName').value.trim()
      if (!validName(name)) {
        message('表示名は12文字以内の文字・数字、ー・_- が使えます。')
        break
      }
      const proof = loadScores(scores).find((r) => r.mine)?.proof || proofOf(g)
      if (!proof) break
      dialog.querySelector<HTMLButtonElement>('[data-action="publish"]')!.disabled = true
      void register(name, proof)
        .then(async (ok) => {
          await refreshPublic()
          if (!conflict && stack.at(-1) === 'online')
            refresh(ok ? '完済記録を公開しました' : 'すでにより速い記録を公開しています')
        })
        .catch((e) => {
          if (!conflict && stack.at(-1) === 'online')
            refresh(
              e.message === '409' ? 'この記録は登録済みです' : '公開に失敗しました。端末の記録は残っています',
            )
        })
      break
    }
    case 'withdraw':
      dialog.querySelector<HTMLButtonElement>('[data-action="withdraw"]')!.disabled = true
      void unpublish()
        .then(async () => {
          await refreshPublic()
          if (!conflict && stack.at(-1) === 'withdrawAsk') {
            back()
            message('公開記録を取り下げました')
          }
        })
        .catch(() => {
          if (!conflict && stack.at(-1) === 'withdrawAsk') refresh('取り下げに失敗しました')
        })
      break
    case 'localRank':
    case 'friendRank':
      board.friends = cmd === 'friendRank'
      refresh()
      break
    case 'addFriend': {
      const guest = board.guest
      if (guest && addScore(scores, guest.proof, guest.name, false)) {
        board.guest = null
        board.friends = true
        history.replaceState(null, '', location.pathname + location.search)
        refresh('フレンドの記録を追加しました')
      } else message('記録を保存できませんでした')
      break
    }
    case 'raceLink':
      void makeRaceLink(g, message)
      break
    case 'raceCopy': {
      const input = $<HTMLInputElement>('raceUrl')
      input.select()
      if (navigator.clipboard)
        navigator.clipboard
          .writeText(input.value)
          .then(() => message('リンクをコピーしました'))
          .catch(() => message('選択したリンクをコピーしてください'))
      break
    }
    case 'trialMode':
    case 'normalMode':
      persist()
      if (!conflict) location.assign(location.pathname + (cmd === 'trialMode' ? '?trial=1' : ''))
      return
    case 'daily':
      world.mode = undefined
      show('daily')
      break
    case 'plan':
      if (command(g, key)) {
        close()
        sub = 0
        world.express = false
        g.paused = false
        message(contracts[g.day.plan].name + 'で営業開始！')
      }
      break
    case 'accept':
      if (command(g, key)) {
        refresh('注文を受けました！')
        beep('build')
      }
      break
    case 'collectOrder': {
      const total = g.order.id >= 0 ? orderReward(g.order.id) : 0
      if (command(g, key)) {
        close()
        celebrate()
        message('注文達成！ お礼 +' + yen(total))
      }
      break
    }
    case 'cancelOrder':
      if (command(g, key)) {
        close()
        show('orders')
      }
      break
    case 'pin':
      world.pin = id
      world.mode = a as Kind
      break
    case 'skipGuide':
      if (g.guide.show) goal('tutorial_skip')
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
      const wins = readyQuests(g)
      if (command(g, key)) {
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
      if (g.day.closed) {
        show('daily')
        break
      }
      g.paused = world.express || !g.paused
      world.express = false
      last = performance.now()
      break
    case 'speed':
      if (g.day.closed) {
        show('daily')
        break
      }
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
      if (isQuiet(g)) {
        g.sound = true
        if (!(g.audio.effects && g.audio.effectsVolume) && !(g.audio.music && g.audio.musicVolume))
          g.audio = start().audio
      } else g.sound = false
      audio.sync(true)
      if (g.sound) beep()
      if (dialog.open) refresh()
      break
    case 'channel': {
      const channel = a as Channel
      g.audio[channel] = !g.audio[channel]
      if (g.audio[channel]) {
        g.sound = true
        if (channel === 'music' && !g.audio.musicVolume) g.audio.musicVolume = 35
        if (channel === 'effects' && !g.audio.effectsVolume) g.audio.effectsVolume = 65
      }
      audio.sync(true)
      if (channel === 'effects') beep()
      refresh()
      break
    }
    case 'retryMusic':
      audio.retry()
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
      const wins = readyQuests(g)
      if (command(g, key)) {
        const total = wins.reduce((n, w) => n + w.reward, 0)
        beep('build')
        message(
          (wins.length === 1 ? wins[0].name + ' 達成！' : wins.length + '件達成！') + '　+' + yen(total),
        )
      } else show('mission')
      break
    }
    case 'extend':
      if (command(g, key)) {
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
      if (command(g, key)) {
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
      if (command(g, key)) {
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
    case 'study':
      if (command(g, key)) {
        refresh(
          a === 'starter'
            ? '全水槽で自動給餌と自動ろ過を開始しました！'
            : names[a as Research] + 'を強化しました！',
        )
        beep('build')
      }
      break
    case 'robot':
      if (command(g, key)) refresh()
      break
    case 'feeder':
      command(g, key)
      refresh(g.feeder ? '自動給餌を始めました' : '自動給餌を止めました')
      break
    case 'improve':
      if (command(g, key)) refresh('全水槽の循環ろ過を強化しました')
      break
    case 'priority':
      command(g, key)
      refresh(n < 0 ? '全水槽で熱を分け合います' : '水槽 ' + (n + 1) + ' を優先します')
      break
    case 'boost':
    case 'burst':
      if (command(g, 'boost')) {
        celebrate()
        close()
        beep('build')
        message('熱ブースト！ ' + durationFor(g, 15) + '秒間、成長3倍・利用料2倍')
      } else show('heat')
      break
    case 'filter':
      show('book:' + a + ':' + b, 'replace')
      $('body').scrollTop = 0
      break
    case 'changeGroup': {
      const group = switchTargets(g, n)
      if (group.length < 2) break
      close()
      goTo('tank', group[0].id)
      for (const t of group) {
        if (command(g, 'change:' + n + ':' + t.id)) world.effect('tank', t.id, 'clean')
      }
      message(group.length + '基で' + species[n].name + 'を飼育開始！')
      break
    }
    case 'change':
      if (command(g, key)) {
        close()
        goTo('tank', id)
        world.effect('tank', id, 'clean')
        message('水槽 ' + (id + 1) + ' で' + species[n].name + 'を飼育開始')
      }
      break
    case 'auto':
      command(g, key)
      refresh(g.auto ? '自動返済を始めました' : '自動返済を止めました')
      break
    case 'pay':
      if (command(g, key)) {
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
      download(dialog.querySelector('canvas')!.toDataURL(), 'shrimp-day-' + dayNumber(g) + '.png')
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
      replaceGame({ ...start(), sound: g.sound, audio: { ...g.audio } })
      message('新しいデータセンターを開業しました')
      break
    default:
      world.mode = undefined
      show(key)
  }
  if (hadDebt && !g.debt) goal('loan_repaid', g.clearedAt)
  if (hadDebt && !g.debt && storeFinish(g)) {
    close()
    show('finish')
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
  if ((e.target as HTMLElement).closest('a[data-share-x]')) goal('x_share_click')
  const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
  if (button && !button.disabled) act(button.dataset.action!)
})
dialog.addEventListener('input', (e) => {
  const input = e.target as HTMLInputElement
  const field = input.dataset.volume
  if (field !== 'musicVolume' && field !== 'effectsVolume') return
  g.audio[field] = input.valueAsNumber
  $(field + 'Value').textContent = g.audio[field] + '%'
  audio.sync(true)
  update()
  persist()
})
dialog.addEventListener('change', (e) => {
  if ((e.target as HTMLInputElement).dataset.volume === 'effectsVolume') beep()
})
controls(world, select, act)
function autoEffect(id: number, kind: Care) {
  if (!reduce.matches && world.targets.some((t) => t.id === id && t.kind === 'tank'))
    world.effect('tank', id, kind, true)
}
function frame(at: number) {
  const dt = Math.max(0, Math.min(1, (at - last) / 1000))
  last = at
  if (!document.hidden && !dialog.open && !g.day.closed && (!g.paused || world.express)) {
    now += dt * (reduce.matches ? 0.3 : 1)
    sub += (dt * (world.express ? 5 : g.speed)) / cadence(g)
    const seconds = Math.floor(sub)
    if (seconds > 0) {
      sub -= seconds
      const { debt, sales, gold, record, shipped } = g,
        open = unlocked(g)
      const cost = g.day.stock,
        awaiting = nextStep(g) === 'ship',
        wasDelivered = delivered(g)
      if (world.express) {
        for (let i = 0; i < seconds && !g.guide.receipt; i++) tick(g, 1, autoEffect)
      } else tick(g, seconds, autoEffect)
      if (awaiting && g.guide.receipt) {
        world.express = false
        persist()
        if (g.guide.show) celebrate(false)
      }
      if (!shipped && g.shipped) goal('first_shipment')
      if (g.sales > sales) reward(harvestIncome(g, { sales, cost }), g.shipped - shipped, g.gold > gold)
      if (g.debt === 0 && debt > 0) {
        goal('loan_repaid', g.clearedAt)
        celebrate()
        if (storeFinish(g)) {
          show('finish')
          persist()
        } else message('借金完済！ 宇宙一の養殖場を目指そう')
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
      else if (g.gold > gold) message('金色の' + species[g.receipts[0].id].name + 'の群れを出荷！ 5倍の売上')
      update()
      if (g.day.closed) {
        world.express = false
        world.mode = undefined
        world.pin = undefined
        update()
        sub = 0
        const profit = netProfit(g.day)
        message('本日終了　利益 ' + (profit >= 0 ? '+' : '−') + yen(Math.abs(profit)) + '　左下の決算へ')
        persist()
      } else if (g.time % 5 < seconds) persist()
    }
  }
  if (!dialog.open) updateCountdown(g, sub)
  if (dirty || (!dialog.open && at - frameAt > 1000 / (reduce.matches ? 12 : 30))) {
    world.draw(now, sub)
    dirty = false
    frameAt = at
  }
  requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange', () => {
  audio.setHidden(document.hidden || conflict)
  if (document.hidden) persist()
  last = performance.now()
})
window.addEventListener('pagehide', () => {
  audio.setHidden(true)
  persist()
})
window.addEventListener('pageshow', () => audio.setHidden(document.hidden || conflict))
if (location.hash.startsWith('#run=')) {
  void readRace(location.hash).then((guest) => {
    board.guest = guest
    if (guest && !dialog.open) show('ranking')
    else if (!guest) message('この完済記録は確認できませんでした')
  })
}
if (trial) message('タイムアタック用の別セーブです')
else if (warning) message(warning)
else if (current.source && JSON.parse(current.source).version === 1)
  message('金額を1万倍に更新。返済率と設備はそのままです')
else if (current.source && JSON.parse(current.source).version === 2)
  message('水槽単位の出荷に更新。過去の匹数も換算しました')
else if (rival) message('日商 ' + yen(rival) + ' に挑戦！ 記録は「経営」で確認')
update()
world.draw(0)
requestAnimationFrame(frame)
