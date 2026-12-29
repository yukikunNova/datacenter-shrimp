import { createHash } from 'node:crypto'
import { verify } from '../src/race.ts'
import { validName } from '../src/records.ts'

const digest = (x) => createHash('sha256').update(x).digest('hex')
const allowed = 'https://yukikunnova.github.io'
const maxBytes = 160000
async function parseBody(request) {
  if (Number(request.headers.get('content-length')) > maxBytes || !request.body) return null
  const reader = request.body.getReader(),
    parts = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > maxBytes) {
      await reader.cancel()
      return null
    }
    parts.push(value)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
}

export function makeHandler(sql) {
  let period = 0,
    writes = 0,
    cache = null
  // 匿名参加。端末に保存したランダムなキーの所有者だけが記録を更新・取り下げできる。
  return async function handle(request) {
    const method = request.method
    const headers = {
      'Access-Control-Allow-Origin': allowed,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    const send = (status, body = {}) => Response.json(body, { status, headers })
    const origin = request.headers.get('origin')
    if ((method !== 'GET' || origin) && origin !== allowed) return send(403)
    if (method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      if (method === 'GET') {
        if (cache && cache.until > Date.now()) return send(200, cache.data)
        const rows =
          await sql`SELECT replay_key AS id, name, seconds, shipped::float8 AS shipped, racks, tanks FROM shrimp.finishes ORDER BY seconds, created_at LIMIT 30`
        const data = { rows }
        cache = { data, until: Date.now() + 10000 }
        return send(200, data)
      }
      if (method !== 'POST') return send(405)
      if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return send(415)
      const now = Math.floor(Date.now() / 60000)
      if (period !== now) {
        period = now
        writes = 0
      }
      if (++writes > 60) return send(429)
      const payload = await parseBody(request).catch(() => null)
      if (!payload || typeof payload.token !== 'string' || !/^[0-9a-f]{64}$/.test(payload.token))
        return send(400)
      const player = digest(payload.token)
      if (payload.remove === true) {
        await sql`DELETE FROM shrimp.finishes WHERE player_key=${player}`
        cache = null
        return send(200, { removed: true })
      }
      if (!validName(payload.name)) return send(400)
      const result = verify(payload.proof)
      if (!result) return send(422)
      const { seconds, shipped, racks, tanks } = result
      const replay = digest(JSON.stringify([payload.proof.rules, seconds, payload.proof.actions]))
      const changed =
        await sql`INSERT INTO shrimp.finishes (player_key,replay_key,name,seconds,shipped,racks,tanks)
    VALUES (${player},${replay},${payload.name},${seconds},${shipped},${racks},${tanks})
    ON CONFLICT(player_key) DO UPDATE SET name=excluded.name,replay_key=excluded.replay_key,seconds=excluded.seconds,
      shipped=excluded.shipped,racks=excluded.racks,tanks=excluded.tanks,
      created_at=CASE WHEN excluded.seconds<finishes.seconds THEN now() ELSE finishes.created_at END
    WHERE excluded.seconds<=finishes.seconds
    RETURNING seconds`
      cache = null
      return send(200, { updated: changed.length === 1 })
    } catch (error) {
      return send(error?.code === '23505' ? 409 : 503)
    }
  }
}
