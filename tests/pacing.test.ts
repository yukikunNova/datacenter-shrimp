import { test } from 'node:test'
import assert from 'node:assert/strict'
import { play, type Style } from './pacing.ts'

for (const [style, lo, hi] of [
  ['relaxed', 60, 120],
  ['learning', 60, 120],
  ['regular', 60, 120],
  ['market', 24, 38],
  ['experienced', 24, 36],
  ['speedrun', 24, 36],
] as const) {
  test('完済までの試算とランキング検算　' + style, () => {
    for (let i = 0; i < 12; i++) {
      const run = play(style as Style, i)
      assert.ok(run.valid, '操作履歴が一致する')
      assert.ok(run.minute >= lo && run.minute <= hi, JSON.stringify(run))
      assert.ok(run.robot > 100)
      assert.ok(run.seconds > 0)
      if (style === 'market') assert.ok(run.seconds < 30 * 60)
    }
  })
}
