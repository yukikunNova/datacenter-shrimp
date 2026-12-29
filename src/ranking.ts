import { animal, icon } from './icons.ts'
import { endpoint, registered, publicBoard } from './online.ts'
import { elapsed, type Game } from './game.ts'
import { duration, proofOf, verify, type Proof } from './race.ts'
import { addScore, loadScores, shareRace, table, validName, type Run } from './records.ts'
import { quantity } from './species.ts'
import { action } from './hud.ts'

export const trial =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('trial') === '1'
export const scores = {
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => localStorage.setItem(k, v),
}
export const board = { guest: null as Run | null, error: '', friends: false, selected: null as Proof | null }
const button = (key: string, label: string, style = '') => action(key, label, label, 'btn ' + style)
export function onlineView(g: Game) {
  const best = loadScores(scores).find((row) => row.mine)
  const proof = best?.proof || proofOf(g)
  const rows = publicBoard.rows
  return {
    title: 'みんなの完済ランキング',
    logo: 'trophy',
    body: `
 <div class="split"><b>最速の30件</b>${button('reloadOnline', '更新する')}</div>
 ${publicBoard.error ? '<p class="warn">' + publicBoard.error + '</p>' : ''}
 <div class="podium">${rows.map((row) => `<div class="${row.rank === 1 ? 'gold' : ''}"><b>${row.rank}位</b><span><em>${row.name}</em><small>${quantity(row.shipped)}出荷 ・ 水槽${row.tanks}基</small></span><b>${duration(row.seconds)}</b></div>`).join('') || '<p>' + (publicBoard.loading ? '読み込み中…' : publicBoard.error ? '記録を取得できません' : 'まだ投稿はありません。最初の完済を目指そう！') + '</p>'}</div>
 ${
   proof && verify(proof)
     ? `<section id="shareRun">
  <h3>自己ベスト　${duration(proof.seconds)}</h3>
  <label>表示名<input id="onlineName" maxlength="12" value="${nickname()}"></label>
  <p>名前・タイム・出荷数・設備数が公開されます。検算のため操作履歴を送りますが、DBには保存しません。</p>
  ${button('publish', 'この記録を公開する', 'primary')}</section>`
     : '<p>完済すると自己ベストを任意で公開できます。</p>'
 }
 <small>同じブラウザで最速の1件を登録。サイトデータを消すと取り下げ用のキーも消えるため、先に取り下げてください。</small>
 ${registered() ? button('withdrawAsk', '公開した記録を取り下げる', 'subtle') : ''}`,
  }
}
const nameKey = 'ebi-call-sign'
function nickname() {
  try {
    const name = localStorage.getItem(nameKey)
    if (validName(name)) return name
  } catch {}
  return 'エビ社長'
}
export function storeFinish(g: Game) {
  const proof = proofOf(g)
  if (!proof || !verify(proof)) {
    board.error = '参考タイムです。旧ルールや検算の上限を超えた記録は登録されません。'
    board.selected = null
    return true
  }
  board.error = addScore(scores, proof, nickname(), true)
    ? ''
    : 'このブラウザには記録を保存できませんでした。'
  board.selected = proof
  return true
}
export function ranking(g: Game, mode: string) {
  const entries = loadScores(scores)
  const current = proofOf(g)
  const best = entries.find((s) => s.mine)
  const checked = current && verify(current) ? current : null
  const share = board.selected || best?.proof || checked
  const rows = table(entries, board.friends)
  const guest = board.guest
  return {
    title: mode === 'finish' ? '完済おめでとう！' : '完済タイムランキング',
    logo: 'trophy',
    body: `
 ${guest ? `<section class="arrival"><h3>${guest.name}からの挑戦状</h3><b class="gold">完済 ${duration(guest.seconds)}</b><p>出荷 ${quantity(guest.shipped)} ・ 水槽 ${guest.tanks}基</p>${button('addFriend', 'フレンドに追加', 'primary')}</section>` : ''}
 <div class="scorecard ${mode === 'finish' ? 'victory' : ''}">
 ${mode === 'finish' ? `<div class="victory-art">${animal(0)}${icon('trophy')}${animal(g.receipts[0]?.id ?? 0)}</div>` : ''}
 <small>${trial ? 'タイムアタック' : '通常の経営'} ・ 借金300億円</small>
 <b>${g.clearedAt ? duration(g.clearedAt) + ' で完済' : !g.debt ? '完済済み' : duration(elapsed(g.time)) + ' 経過'}</b>
 <span>自己ベスト　${best ? duration(best.seconds) : '未記録'}</span>
 ${mode === 'finish' ? '<small>パソコン1台の排熱から、' + g.floors + '階建ての宇宙養殖場へ。<br>' + quantity(g.shipped) + '出荷 ・ ロボがお世話した回数 ' + (g.lab.fed + g.lab.cleaned).toLocaleString('ja-JP') + '回</small>' : ''}
 </div>
 ${mode === 'finish' ? button('share', '完済の記念写真をシェア', 'orange') : ''}
 ${board.error ? '<small class="warn">' + board.error + '</small>' : ''}
 ${(!g.actions || (g.clearedAt && !checked)) && !board.error ? '<small>旧セーブや記録上限を超えた経営は参考タイムです。新規開始でランキングに参加できます。</small>' : ''}
 <p>短いゲーム内時間で完済するほど上位。倍速でも同じ基準です。停止中や決算待ちの時間は含みません。</p>
 ${endpoint ? button('online', 'みんなのランキングを見る', 'primary') : ''}
 <div class="actions">${button('localRank', '自分の記録', !board.friends ? 'active' : '')}${button('friendRank', 'フレンド対戦', board.friends ? 'active' : '')}</div>
 <div class="podium">
 ${rows.length ? rows.map((r) => `<div class="${r.rank === 1 ? 'gold' : ''}"><b>${r.rank}位</b><span><em class="${share && r.id === JSON.stringify(share) ? 'currentName' : ''}">${r.name}</em><small>${entries.find((e) => e.id === r.id)?.mine ? '自分' : '友達'} ・ ${quantity(r.shipped)}出荷</small></span><b>${duration(r.seconds)}</b></div>`).join('') : '<p>完済すると、ここに順位がつきます。</p>'}
 </div>
 <small>このブラウザに自分と友達の上位10件ずつを保存。友達の挑戦リンクを開くと記録を追加できます。</small>
 ${
   share
     ? `<section id="shareRun"><h3>記録をシェア　${duration(share.seconds)}</h3>
 <label>表示名<input id="raceName" aria-label="表示名" maxlength="12" value="${nickname()}"></label>
 <small>名前とゲーム内の操作履歴をリンクに含めます。リンクを受け取った人が記録を再計算できます。</small>
 ${button('raceLink', '挑戦リンクを作成', 'primary')}
 <div id="raceResult" hidden><input id="raceUrl" aria-label="挑戦リンク" readonly>${button('raceCopy', '挑戦リンクをコピー')}</div></section>`
     : ''
 }
 ${trial ? button('normalMode', '通常の経営に戻る', 'primary') : button('trialMode', 'タイムアタックへ', 'purple')}
 <small>${trial ? '通常のセーブには影響しません。再挑戦は設定の「最初からやり直す」から。' : 'タイムアタックは別のセーブで遊べます。通常の経営でも完済タイムは記録されます。'}</small>`,
  }
}

export async function makeRaceLink(g: Game, report: (message: string) => void) {
  const name = document.querySelector<HTMLInputElement>('#raceName')!.value.trim()
  if (!validName(name)) {
    report('表示名は12文字以内の文字・数字、ー・_- が使えます。')
    return
  }
  const proof = board.selected || loadScores(scores).find((r) => r.mine)?.proof || proofOf(g)
  if (!proof) return
  try {
    const link = await shareRace(proof, name)
    if (!document.getElementById('raceResult')) return
    document.querySelector<HTMLInputElement>('#raceUrl')!.value = link
    document.getElementById('raceResult')!.hidden = false
    addScore(scores, proof, name, true)
    const shown = document.querySelector('.currentName')
    if (shown) shown.textContent = name
    try {
      localStorage.setItem(nameKey, name)
    } catch {}
    document.getElementById('raceResult')!.scrollIntoView({ block: 'nearest' })
  } catch {
    report('このブラウザでは挑戦リンクを作れませんでした。')
  }
}
