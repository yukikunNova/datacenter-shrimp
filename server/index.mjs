import postgres from 'postgres'
import { makeHandler } from './handler.mjs'

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing')
const sql = postgres(process.env.DATABASE_URL, {
  max: 3,
  idle_timeout: 10,
  connect_timeout: 8,
  prepare: false,
  ssl: 'verify-full',
})
export default { fetch: makeHandler(sql) }
