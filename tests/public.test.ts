import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publication } from '../src/share.ts'
test('X とリンクカードに公開先のゲーム画面が使われる', () => {
  const html = readFileSync('index.html', 'utf8')
  assert.ok(html.includes('summary_large_image'))
  assert.ok(html.includes(publication + 'preview.png'))
  const image = readFileSync('public/preview.png')
  assert.equal(image.readUInt32BE(16), 1200)
  assert.equal(image.readUInt32BE(20), 630)
})

test('完済の投稿にタイムと出荷数を載せ、公開キーやプレイ履歴を含めない', async () => {
  const { simulate } = await import('./pacing.ts')
  const { duration } = await import('../src/race.ts')
  const { quantity } = await import('../src/species.ts')
  const { postText } = await import('../src/share.ts')
  const g = simulate('market')
  const text = postText(g)
  assert.ok(text.includes('300億円'))
  assert.ok(text.includes(duration(g.clearedAt)))
  assert.ok(text.includes(quantity(g.shipped)))
  assert.ok(text.includes('リプ'))
  assert.ok(!text.includes('actions') && !text.includes('token'))
})
