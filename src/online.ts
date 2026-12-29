import { type Entry, ranked, type Proof, verify } from './race.ts'
import { validName } from './records.ts'
import { apiUrl } from './rank-config.ts'

export const endpoint = import.meta.env?.VITE_RANK_ENDPOINT || apiUrl
export const publicBoard = { loading: false, rows: [] as ReturnType<typeof ranked>, error: '' }
const privateKey = 'ebi-rank-key-v1'
const isId = (id: string) => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id)
const isCount = (n: number) => Number.isSafeInteger(n) && n >= 0
export function readTable(input: unknown) {
  const { rows } = input as { rows: Entry[] }
  if (
    !Array.isArray(rows) ||
    rows.length > 30 ||
    !rows.every(
      (r) =>
        validName(r.name) &&
        isId(r.id) &&
        isCount(r.seconds) &&
        r.seconds > 0 &&
        isCount(r.shipped) &&
        isCount(r.racks) &&
        isCount(r.tanks),
    )
  )
    throw Error('Invalid response')
  return ranked(rows)
}
export function uploadData(name: string, token: string, proof: Proof) {
  if (!validName(name) || !isId(token) || !verify(proof)) throw Error('Invalid score')
  return { name, token, proof: { rules: proof.rules, seconds: proof.seconds, actions: proof.actions } }
}
export function registered() {
  try {
    return !!localStorage.getItem(privateKey)
  } catch {
    return false
  }
}
async function request(payload?: object) {
  if (!endpoint) throw Error('Offline')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const r = await fetch(endpoint, {
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'error',
      ...(payload
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
        : {}),
    })
    if (!r.ok) throw Error(String(r.status))
    return await r.json()
  } finally {
    clearTimeout(timer)
  }
}
export async function refreshPublic() {
  if (publicBoard.loading) return
  publicBoard.loading = true
  publicBoard.error = ''
  try {
    publicBoard.rows = readTable(await request())
  } catch {
    publicBoard.error = 'ランキングに接続できません。端末内の記録はそのままです。'
  } finally {
    publicBoard.loading = false
  }
}
export async function register(name: string, proof: Proof) {
  let token = localStorage.getItem(privateKey)
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    localStorage.setItem(privateKey, token)
  }
  return (await request(uploadData(name, token, proof))).updated === true
}
export async function unpublish() {
  const token = localStorage.getItem(privateKey)
  if (!token || !(await request({ remove: true, token })).removed) throw Error('Removal failed')
  localStorage.removeItem(privateKey)
}
