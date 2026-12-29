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
