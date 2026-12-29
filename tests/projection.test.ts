import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start, slots } from '../src/game.ts'
import { project, point, locate, center, hit, STEP } from '../src/projection.ts'

test('立体座標を回転し、各視点で正しい区画に戻せる', () => {
  const g = start()
  g.floors = 50
  g.farms = 25
  for (let view = 0; view < 4; view++) {
    const seen = new Set<string>()
    for (const kind of ['rack', 'tank'] as const) {
      for (const id of slots(g, kind)) {
        const pos = point(kind, id)
        const screen = project(pos, view)
        const key = JSON.stringify(pos)
        assert.ok(!seen.has(key))
        seen.add(key)
        const selected = locate(screen, pos.h, view)
        assert.ok(Math.abs(pos.x - selected.x) < 0.001 && Math.abs(pos.z - selected.z) < 0.001)
      }
    }
  }
})
test('棟の真上に積み上がり、別の階を中央に表示できる', () => {
  const a = point('rack', 0),
    b = point('rack', 6)
  assert.equal(a.x, b.x)
  assert.equal(a.z, b.z)
  assert.equal(b.h - a.h, STEP)
  assert.ok(Number.isFinite(center(start(), 1, 2).x))
})
test('手前側の見える設備をタップ。建設中は空きマス優先', () => {
  const data = [
    { x: 10, y: 20, h: 50, kind: 'rack', id: 1, empty: true },
    { x: 10, y: 27, h: 50, kind: 'tank', id: 4, empty: false },
  ] as const
  assert.equal(hit(data, 10, 13)?.id, 4)
  assert.equal(hit(data, 10, 13, 'rack')?.id, 1)
  assert.equal(hit(data, 80, 95), undefined)
})
test('養殖場の遠端をカメラの中心に置いても描画対象から外れない', async () => {
  const { visibleRow } = await import('../src/projection.ts')
  for (let v = 0; v < 4; v++) {
    for (const i of [1, 10, 100, 1000]) {
      const { x, y } = project({ x: 2.4, z: -i * 2, h: 0 }, v)
      assert.ok(Math.abs(visibleRow(350 - x, 190 - y, 700, 380, v) + 2 * i) < 1)
    }
  }
})

test('2階の支柱は手前の水槽より先に描き、奥にあるラックの前に立つ', async () => {
  const { supports, project } = await import('../src/projection.ts')
  const [a, b, c, d] = supports(1, 0)
  assert.equal(a.y, project({ x: -0.43, z: 0.58, h: 0 }, 0).y)
  assert.ok(c.y < project({ x: 2.4, z: 2, h: 0 }, 0).y)
  assert.ok(d.y > project({ x: 1, z: 3, h: 0 }, 0).y)
  assert.equal(b.y - supports(2, 0)[1].y, 90)
})
