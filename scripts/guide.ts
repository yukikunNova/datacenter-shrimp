import { species, quantity } from '../src/species.ts'
import { needFor } from '../src/game.ts'
import { yen } from '../src/money.ts'
export const guidePages = {
  index: '遊び方',
  contracts: '決算と契約',
  automation: '飼育と自動化',
  records: '完済への道',
  atlas: '全100種の図鑑',
  privacy: 'プライバシー',
}
export function masthead(page: string) {
  const links = Object.entries(guidePages)
    .filter(([id]) => id !== 'privacy')
    .map(([id, name]) => `<a href="${id}.html" ${id === page ? 'aria-current="page"' : ''}>${name}</a>`)
    .join('')
  return `<a class="skip" href="#main">本文へ</a>
 <header class="site-head"><div class="wrap">
 <a class="logo" href="index.html"><img src="/shrimp.png" width="46" height="46" alt="">
 <span>エビデータセンター<small>宇 宙 養 殖 ガ イ ド</small></span></a>
 <a class="play" data-play href="../">▶ ゲームを開く</a>
 </div></header>
 <nav class="guide-nav wrap" aria-label="攻略記事">${links}</nav>`
}
export const colophon = (
  id: string,
) => `<footer class="wrap"><p>エビデータセンター　<span>yukikunNova</span></p>
 <div><a href="privacy.html#analysis">アクセス解析の設定</a><a href="privacy.html" ${id === 'privacy' ? 'aria-current="page"' : ''}>プライバシーと広告</a><a href="https://github.com/yukikunNova/datacenter-shrimp" rel="noreferrer">ソースコード</a><a href="https://github.com/yukikunNova/datacenter-shrimp/issues" rel="noreferrer">不具合報告</a></div></footer>`
export function cards() {
  return species
    .map((s) => {
      const tier = needFor(s.id)
      const eye = `background-position:${((s.id % 10) / 9) * 100}% ${(Math.floor(s.id / 10) / 9) * 100}%`
      return `<article class="specimen" data-kind="${s.dream ? 'dream' : 'real'}" data-name="${s.name}" data-heat="${s.heat}" data-id="${s.id}" data-value="${s.batchSize * s.unitPrice}">
     <div class="eyebrow"><span>No.${String(s.id + 1).padStart(3, '0')}</span><b>${s.dream ? '空想種' : '実在種'}</b></div>
     <div class="life" style="${eye}" aria-hidden="true"></div>
     <h2>${s.name}</h2><p>${s.note}</p>
     <dl><div><dt>適温・必要な熱</dt><dd>${s.temp}℃ ・ ${s.heat} kW</dd></div>
     <div><dt>1水槽</dt><dd>${quantity(s.batchSize)}</dd></div>
     <div><dt>通常売上</dt><dd>${yen(s.batchSize * s.unitPrice)}</dd></div>
     <div><dt>解放</dt><dd>${tier ? tier.toLocaleString('ja-JP') + '回出荷' : '最初から'}</dd></div></dl>
   </article>`
    })
    .join('\n')
}
