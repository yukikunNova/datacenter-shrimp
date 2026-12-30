import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cards, masthead, colophon, guidePages } from './scripts/guide.ts'
import { placement } from './scripts/placements.ts'

const chapters = Object.keys(guidePages).map((id) => 'guide/' + id + '.html')
const publisher = readFileSync('adsense/ads.txt', 'utf8').trim().split(', ')[1]
export default defineConfig(({ command, mode }) => ({
  build: { rolldownOptions: { input: ['index.html', ...chapters].map((path) => resolve(path)) } },
  plugins: [
    {
      // ゲームと独立して読み込み、タグが遮断されても他のモジュールには影響させない。
      name: 'visit-consent',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          const page = ctx.filename.slice(process.cwd().length + 1).replaceAll('\\', '/')
          if (!['index.html', ...chapters].includes(page)) return html
          const src = page === 'index.html' ? './visit.js' : '../visit.js'
          return html.replace('</head>', '<script type="module" src="' + src + '"></script>\n</head>')
        },
      },
    },
    {
      name: 'shrimp-guide',
      transformIndexHtml: {
        order: 'pre',
        handler(source, ctx) {
          const path = '/' + ctx.filename.slice(process.cwd().length + 1).replaceAll('\\', '/')
          const env = command === 'build' && mode === 'production' ? process.env : {}
          const ad = placement(path, env, publisher)
          const html = source.replace('</head>', ad.head + '\n</head>')
          if (!path.startsWith('/guide/')) return html
          const id = path.split('/').pop()!.split('.')[0]
          return html
            .replace('<!--masthead-->', masthead(id))
            .replace('<!--colophon-->', colophon(id))
            .replace('<!--article-unit-->', ad.unit)
            .replace(
              '<!--privacy-status-->',
              env.ADSENSE_MODE === 'live'
                ? 'このサイトの一部の攻略記事にはGoogle AdSenseの広告を掲載しています。'
                : '現在、このサイトではGoogle AdSenseの広告を配信していません。',
            )
            .replace('<!--species-->', () => cards())
        },
      },
    },
  ],
}))
