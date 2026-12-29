// ビルド時にだけ処理する。ゲーム本体のJavaScriptには広告配信コードを含めない。
const articles = new Set(['/guide/contracts.html', '/guide/automation.html', '/guide/records.html'])
export function placement(path: string, env: Record<string, string | undefined>, publisher: string) {
  const mode = env.ADSENSE_MODE || 'off'
  const client = env.ADSENSE_CLIENT
  if (mode === 'off') return { head: '', unit: '' }
  if (mode !== 'verify' && mode !== 'live')
    throw Error('ADSENSE_MODE は off、verify、live から選択してください')
  if (!/^pub-\d{16}$/.test(publisher) || client !== 'ca-' + publisher)
    throw Error('Web版のパブリッシャーIDと準備したads.txtを照合してください')
  const tag = '<meta name="google-adsense-account" content="' + client + '">'
  if (mode === 'verify') return { head: tag, unit: '' }
  const slot = env.ADSENSE_SLOT
  if (!slot || !/^\d{10}$/.test(slot)) throw Error('Web用ディスプレイ広告のdata-ad-slotを指定してください')
  if (!articles.has(path)) return { head: tag, unit: '' }
  return {
    head:
      tag +
      '\n<script async crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' +
      client +
      '"></script>',
    unit: `<aside class="advertisement" aria-label="広告">
    <small>広告</small>
    <ins class="adsbygoogle Shrimp_Article_Banner" style="display:inline-block" data-ad-client="${client}" data-ad-slot="${slot}"></ins>
    <script>(window.adsbygoogle=window.adsbygoogle||[]).push({})</script>
    </aside>`,
  }
}
