import { tick, beginDay, DAY, type Game } from '../src/game.ts'
// 複数日にまたがる試験だけ、毎朝プレイヤーが契約を選ぶ。
export function trade(g: Game, seconds: number, plan: 'farm' | 'cloud' = 'farm') {
  while (seconds > 0) {
    if (g.day.closed && !beginDay(g, plan)) throw Error('営業を開始できません')
    const step = Math.min(DAY - (g.time % DAY), seconds)
    tick(g, step)
    seconds -= step
  }
}
