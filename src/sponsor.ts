import { dayNumber, type Game } from './game.ts'
import type { World } from './world.ts'

// ゲーム内では直接契約した静止画しか扱わない。AdSenseは記事のビルド時にだけ設定する。
type Campaign = { name: string; link: string; image: string }
export function validSponsor(value: unknown): value is Campaign {
  if (!value || typeof value !== 'object') return false
  const { name, link, image } = value as Campaign
  if (typeof name !== 'string' || !name.trim() || name.length > 42) return false
  if (typeof image !== 'string' || !/^sponsors\/[A-Za-z0-9_-]+\.(png|jpe?g)$/.test(image)) return false
  if (typeof link !== 'string') return false
  try {
    const url = new URL(link)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

export function sponsorPlacement(g: Game, wide: boolean, trial: boolean) {
  if (trial || g.guide.show || dayNumber(g) < 2) return 'none'
  if (g.day.closed) return 'settlement'
  return wide ? 'rail' : 'none'
}

export function setupSponsor(world: World, trial: boolean, config: unknown) {
  if (trial || !validSponsor(config)) return () => {}
  const wide = matchMedia(
    '(min-width: 1680px) and (min-height: 800px) and (min-aspect-ratio: 17/10) and (hover: hover) and (pointer: fine)',
  )
  const card = document.createElement('aside')
  card.className = 'partner'
  card.setAttribute('aria-label', '広告')
  const name = document.createElement('small')
  name.textContent = '広告　' + config.name
  const a = document.createElement('a')
  a.href = config.link
  a.target = '_blank'
  a.rel = 'sponsored nofollow noopener noreferrer'
  const img = new Image()
  img.alt = config.name + 'のサイトを新しいタブで開く'
  a.append(img)
  card.append(name, a)
  const source = './' + config.image
  let ready = false

  function sync() {
    const slot = sponsorPlacement(world.g, wide.matches, trial)
    const rail = slot === 'rail'
    const dest = rail
      ? document.body
      : slot === 'settlement'
        ? document.getElementById('settlementEnd')
        : null
    if (!ready) {
      if (dest && !img.hasAttribute('src')) img.src = source
      return
    }
    if (dest && card.parentElement !== dest) dest.append(card)
    else if (!dest && card.parentElement) card.remove()
    if (document.body.classList.contains('has-partner') !== rail) {
      document.body.classList.toggle('has-partner', rail)
      world.resize()
      world.draw(world.time)
    }
  }
  img.onload = () => {
    // 3:1の静止画。破損や別サイズでは表示しない。
    ready = img.naturalWidth > 0 && img.naturalWidth === 3 * img.naturalHeight
    sync()
  }
  img.onerror = () => {
    ready = false
    sync()
  }
  wide.addEventListener('change', sync)
  return sync
}
