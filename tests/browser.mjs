import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createServer } from 'vite'
export const out = process.env.OUTPUT_DIR || 'output/playwright'
await mkdir(out, { recursive: true })
export const server = process.env.BASE_URL
  ? null
  : await createServer({ server: { host: '127.0.0.1' }, logLevel: 'error' })
await server?.listen()
export const url = process.env.BASE_URL || server.resolvedUrls.local[0]
const engine = process.env.WEBKIT ? webkit : chromium
export const browser = await engine.launch(
  process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : engine === webkit || existsSync(engine.executablePath())
      ? {}
      : { channel: 'chrome' },
)
