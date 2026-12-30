// 紹介ページ・ゲーム・ガイド共通。Googleのスクリプトは同意した場合にだけ取得する。
const ID = 'G-MNG032Z1EW'
const host = 'https://yukikunnova.github.io'
const base = '/datacenter-shrimp/'
const guide = base + 'guide/'
const privacy = guide + 'privacy.html'
const allowed = new Set([
  '/',
  base,
  guide,
  ...['contracts', 'automation', 'records', 'atlas', 'privacy'].map((id) => guide + id + '.html'),
])
const preference = 'dcs.analytics.v1'
const conversion = new Set([
  'game_start',
  'tutorial_begin',
  'tutorial_complete',
  'tutorial_skip',
  'first_shipment',
  'care_automated',
  'day_two',
  'ranking_open',
  'x_share_click',
])

function publicPath(url) {
  if (url.origin !== host) return null
  const path = url.pathname.replace(/\/index\.html$/, '/')
  return allowed.has(path) ? path : null
}

export function pageInfo(href, referrer = '') {
  let url
  try {
    url = new URL(href)
  } catch {
    return null
  }
  const path = publicPath(url)
  if (!path) return null
  const section = path === '/' ? 'home' : path === base ? 'game' : 'guide'
  let source = ''
  try {
    const r = new URL(referrer)
    if (r.origin === host) source = host + (publicPath(r) || '/')
    else if (['https:', 'http:'].includes(r.protocol)) source = r.origin + '/'
  } catch {}
  const info = { page_location: host + path, page_referrer: source, section }
  if (section === 'game') info.play_mode = url.searchParams.get('trial') === '1' ? 'trial' : 'normal'
  if (
    url.searchParams.get('utm_source') === 'x' &&
    url.searchParams.get('utm_medium') === 'social' &&
    url.searchParams.get('utm_campaign') === 'shrimp_share'
  ) {
    Object.assign(info, { campaign_source: 'x', campaign_medium: 'social', campaign_name: 'shrimp_share' })
  }
  return info
}

export function gameEvent(name, seconds) {
  if (conversion.has(name)) return {}
  if (name === 'loan_repaid' && Number.isSafeInteger(seconds) && seconds > 0) return { game_seconds: seconds }
  return null
}

function stored() {
  try {
    const v = localStorage.getItem(preference)
    return v === 'yes' || v === 'no' ? v : null
  } catch {
    return null
  }
}

function clearCookies() {
  try {
    for (const pair of document.cookie.split(';')) {
      const name = pair.trim().split('=')[0]
      if (name !== 'dcs_ga' && name !== 'dcs_ga_' + ID.slice(2)) continue
      for (const domain of ['', '; Domain=' + location.hostname]) {
        document.cookie = name + '=; Max-Age=0; Path=/; Secure; SameSite=Lax' + domain
      }
    }
  } catch {}
}

function createTracker(info) {
  let initialized = false
  let enabled = false
  let viewed = false
  const noAds = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }
  function tag() {
    window.dataLayer.push(arguments)
  }
  function activate() {
    if (enabled) return
    enabled = true
    window['ga-disable-' + ID] = false
    window.dataLayer = window.dataLayer || []
    if (!initialized) {
      initialized = true
      const settings = {
        ...info,
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_domain: location.hostname,
        cookie_prefix: 'dcs',
        cookie_flags: 'SameSite=Lax;Secure',
        cookie_expires: 90 * 86400,
      }
      // 初期化時にタグが既定のページビューやCookieを生成する前に適用する。
      tag('consent', 'default', { ...noAds, analytics_storage: 'denied' })
      tag('set', settings)
      tag('consent', 'update', { ...noAds, analytics_storage: 'granted' })
      tag('js', new Date())
      tag('config', ID, settings)
      const script = document.createElement('script')
      script.async = true
      script.referrerPolicy = 'origin'
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID
      document.head.append(script)
    } else tag('consent', 'update', { ...noAds, analytics_storage: 'granted' })
    if (!viewed) {
      viewed = true
      tag('event', 'page_view', { send_to: ID, ...info })
    }
  }
  function disable() {
    window['ga-disable-' + ID] = true
    if (enabled) {
      enabled = false
      tag('consent', 'update', { ...noAds, analytics_storage: 'denied' })
    }
    clearCookies()
  }
  if (info.section === 'game') {
    window.addEventListener('shrimp:goal', (e) => {
      if (!enabled) return
      const params = gameEvent(e.detail?.name, e.detail?.seconds)
      if (params) tag('event', e.detail.name, { ...params, play_mode: info.play_mode, send_to: ID })
    })
  }
  return { activate, disable }
}

function panel(inline) {
  const region = document.createElement(inline ? 'div' : 'aside')
  region.setAttribute('aria-label', 'アクセス解析の設定')
  region.id = 'dc-choice'
  const root = region.attachShadow({ mode: 'open' })
  root.innerHTML = `<style>
 :host{display:block;color:#e8f0ff;font:14px/1.5 system-ui,sans-serif;color-scheme:dark;text-align:left}
 :host([hidden]){display:none}
 :host(aside){position:fixed;bottom:0;left:0;right:0;z-index:12;background:#101630;border-top:1px solid #44527b;box-shadow:0 -3px 14px #04061542}
 .row{display:flex;align-items:center;justify-content:center;gap:10px 24px;padding:10px 16px max(10px,env(safe-area-inset-bottom));box-sizing:border-box}
 .labels{font-size:13px}
 button{font:600 13px/1 system-ui,sans-serif;background:#202c49;color:#e4eeff;border:1px solid #7186ad;cursor:pointer;border-radius:6px;min-height:40px;min-width:92px;padding:8px 12px;touch-action:manipulation}
 button[aria-pressed=true]{border-color:#70f1c9;color:#70f1c9;background:#19303c}
 a{color:#7de7f5;text-underline-offset:3px;white-space:nowrap}
 button:focus-visible,a:focus-visible{outline:3px solid #ffdc88}
 button:hover{background:#304066}
 .actions{display:flex;gap:8px;flex:none}
 :host(div) .row{justify-content:space-between;background:#131c35;border-radius:6px;padding:12px;flex-wrap:wrap}
 @media(max-width:720px){.row{gap:7px;padding:7px 9px max(7px,env(safe-area-inset-bottom))}.labels{font-size:12px}.actions{gap:5px}button{min-width:80px;padding:8px;font-size:12px}}
 @media(max-width:520px){.row{display:grid;grid-template-columns:1fr;gap:5px}.actions{display:grid;grid-template-columns:1fr 1fr}button{min-height:35px}.labels{line-height:1.4}}
 @media(max-height:560px) and (min-width:521px){.row{padding-block:5px}button{min-height:34px}}
 </style>
 <div class="row">
 <div class="labels" role="status">${inline ? '' : 'Google アナリティクスのCookieで閲覧・プレイ状況を分析してもよいですか？ <a href="' + privacy + '#analysis" target="_blank" rel="noopener noreferrer">詳細</a>'}</div>
 <div class="actions"><button type="button" value="no">許可しない</button><button type="button" value="yes">許可する</button></div></div>`
  return { region, buttons: root.querySelectorAll('button'), label: root.querySelector('.labels') }
}

function boot(info) {
  const tracker = createTracker(info)
  const inline = document.getElementById('analysis-choice')
  const ui = panel(!!inline)
  ui.region.hidden = true
  ;(inline || document.body).append(ui.region)
  let lastHeight = 0
  const resize = () => {
    if (inline) return
    const height = Math.ceil(ui.region.getBoundingClientRect().height)
    if (height === lastHeight) return
    lastHeight = height
    document.documentElement.style.setProperty('--dc-consent-height', height + 'px')
    window.dispatchEvent(new Event('shrimp:resize'))
  }
  let writeFailure = false
  function apply(value) {
    if (writeFailure) return
    if (inline) {
      ui.label.textContent =
        'アクセス解析　' + (value === 'yes' ? '許可中' : value === 'no' ? '停止中' : '未選択')
      for (const b of ui.buttons) b.setAttribute('aria-pressed', String(value === b.value))
    }
    ui.region.hidden = !inline && value !== null
    resize()
    if (value === 'yes') tracker.activate()
    else tracker.disable()
  }
  function stopAfterFailure() {
    if (writeFailure) return
    writeFailure = true
    tracker.disable()
    ui.label.textContent =
      '設定を保存できません。このページの解析を停止しました。ほかのタブや次回の設定をご確認ください。'
    if (inline) {
      for (const b of ui.buttons) b.setAttribute('aria-pressed', 'false')
    } else {
      const dismiss = document.createElement('button')
      dismiss.textContent = '閉じる'
      dismiss.addEventListener('click', () => {
        ui.region.hidden = true
        resize()
      })
      ui.buttons[0].parentElement.replaceChildren(dismiss)
    }
    resize()
  }
  let stopChannel
  try {
    stopChannel = new BroadcastChannel(preference)
    stopChannel.onmessage = (e) => {
      if (e.data === 'stop') stopAfterFailure()
    }
  } catch {}
  for (const b of ui.buttons)
    b.addEventListener('click', () => {
      try {
        localStorage.setItem(preference, b.value)
        if (stored() !== b.value) throw Error('保存未完了')
      } catch {
        if (b.value === 'no') {
          try {
            localStorage.removeItem(preference)
            if (stored() === 'yes') stopChannel?.postMessage('stop')
          } catch {
            stopChannel?.postMessage('stop')
          }
        }
        stopAfterFailure()
        return
      }
      writeFailure = false
      apply(b.value)
    })
  if (!inline && 'ResizeObserver' in window) new ResizeObserver(resize).observe(ui.region)
  window.addEventListener('storage', (e) => {
    if (e.key === preference || e.key === null) apply(stored())
  })
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) apply(stored())
  })
  apply(stored())
}

if (typeof document !== 'undefined' && /^G-[A-Z0-9]+$/.test(ID)) {
  const info = pageInfo(location.href, document.referrer)
  if (info) boot(info)
}
