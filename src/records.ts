import { verify, ranked, type Proof, type Entry } from './race.ts'

type Store = Pick<Storage, 'getItem' | 'setItem'>
export const scoreboard = 'ebi-races-1'
export type Run = Entry & { mine: boolean; proof: Proof }
export const validName = (name: unknown): name is string =>
  typeof name === 'string' && /^[\p{L}\p{N}ー・_-]{1,12}$/u.test(name)

function run(proof: Proof, name: string, mine: boolean): Run | null {
  if (!validName(name)) return null
  const score = verify(proof)
  if (!score) return null
  const clean: Proof = { rules: 1, seconds: proof.seconds, actions: proof.actions }
  return { ...score, id: JSON.stringify(clean), name, proof: clean, mine }
}
export function loadScores(store: Store): Run[] {
  try {
    const parsed = JSON.parse(store.getItem(scoreboard) || '[]')
    if (!Array.isArray(parsed)) return []
    const result: Run[] = []
    for (const row of parsed.slice(0, 20)) {
      const record = run(row?.proof, row?.name, row?.mine === true)
      if (record) result.push(record)
    }
    return result
  } catch {
    return []
  }
}
export function addScore(store: Store, proof: Proof, name: string, mine: boolean) {
  const record = run(proof, name, mine)
  if (!record) return false
  const rows = loadScores(store)
  if (!mine && rows.some((row) => row.mine && row.id === record.id)) return true
  const next = [...rows.filter((row) => row.id !== record.id), record].sort((a, b) => a.seconds - b.seconds)
  const best = [
    ...next.filter((row) => row.mine).slice(0, 10),
    ...next.filter((row) => !row.mine).slice(0, 10),
  ]
  try {
    if (!best.includes(record)) return false
    store.setItem(scoreboard, JSON.stringify(best.map(({ name, mine, proof }) => ({ name, mine, proof }))))
    return true
  } catch {
    return false
  }
}
export function table(rows: Run[], includeFriends: boolean) {
  return ranked(rows.filter((r) => r.mine || includeFriends))
}

async function transform(data: Uint8Array, decode: boolean) {
  const stream = decode ? new DecompressionStream('deflate') : new CompressionStream('deflate')
  const reader = new Blob([new Uint8Array(data)]).stream().pipeThrough(stream).getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > 180000) {
      await reader.cancel()
      throw Error('記録が長すぎます')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let i = 0
  for (const part of chunks) {
    bytes.set(part, i)
    i += part.length
  }
  return bytes
}
// フラグメントはブラウザで読み取る。保存データ全体や端末情報はリンクに含めない。
export async function shareRace(proof: Proof, name: string) {
  const row = run(proof, name, true)
  if (!row) throw Error('無効な記録です')
  const bytes = await transform(new TextEncoder().encode(JSON.stringify([name, row.proof])), false)
  if (bytes.length > 32000) throw Error('リンクが長すぎます')
  let raw = ''
  for (const byte of bytes) raw += String.fromCharCode(byte)
  return (
    'https://yukikunnova.github.io/datacenter-shrimp/#run=' +
    btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  )
}
export async function readRace(hash: string) {
  try {
    if (hash.length > 44000 || !/^#run=[A-Za-z0-9_-]+$/.test(hash)) return null
    const b64 = hash.slice(5).replaceAll('-', '+').replaceAll('_', '/')
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const [name, proof] = JSON.parse(new TextDecoder().decode(await transform(bytes, true)))
    return run(proof, name, false)
  } catch {
    return null
  }
}
