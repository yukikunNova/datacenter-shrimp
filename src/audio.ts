import type { Game } from './game.ts'

export type Channel = 'music' | 'effects'
export function isQuiet(g: Game) {
  const a = g.audio
  return !g.sound || (!(a.music && a.musicVolume) && !(a.effects && a.effectsVolume))
}

// 全音声で一つのクロックを共有する。BGMは初めて音を出す操作まで取得しない。
export class GameAudio {
  private context?: AudioContext
  private music?: GainNode
  private effects?: GainNode
  private state: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  private away = false
  private game: Game
  private notify: () => void
  constructor(game: Game, notify: () => void) {
    this.game = game
    this.notify = notify
  }
  get status() {
    const g = this.game
    if (!g.sound) return '全体を消音中'
    if (!g.audio.music || !g.audio.musicVolume) return 'BGM停止中'
    if (!window.AudioContext) return '音声非対応'
    if (this.state === 'failed') return 'BGM読込失敗'
    if (this.state === 'loading') return '読み込み中'
    return this.context?.state === 'running' && this.state === 'ready' ? '再生中' : '再生待ち'
  }
  get canRetry() {
    return this.state === 'failed'
  }
  retry() {
    if (this.canRetry) this.state = 'idle'
    this.sync(true)
  }
  setHidden(value: boolean) {
    this.away = value
    this.sync()
  }
  private async load(ctx: AudioContext, gain: GainNode) {
    this.state = 'loading'
    this.notify()
    try {
      const response = await fetch(new URL('orbital-tide.mp3', document.baseURI))
      if (!response.ok) throw Error()
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(gain)
      source.start()
      this.state = 'ready'
    } catch {
      this.state = 'failed'
    }
    this.sync()
  }
  sync(gesture = false) {
    const g = this.game
    if (!window.AudioContext) return
    try {
      if (this.away || isQuiet(g)) {
        if (this.context && this.context.state !== 'suspended') void this.context.suspend().catch(() => {})
        return
      }
      if (!this.context && gesture) {
        const ctx = (this.context = new AudioContext())
        this.music = ctx.createGain()
        this.effects = ctx.createGain()
        this.music.gain.value = 0
        this.effects.gain.value = 0
        this.music.connect(ctx.destination)
        this.effects.connect(ctx.destination)
        ctx.onstatechange = this.notify
      }
      const ctx = this.context
      if (!ctx || !this.music || !this.effects) return
      if (ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {})
      for (const name of ['music', 'effects'] as const) {
        const node = this[name]!
        const level = g.audio[name] ? g.audio[(name + 'Volume') as 'musicVolume' | 'effectsVolume'] / 100 : 0
        node.gain.setTargetAtTime(level, ctx.currentTime, 0.018)
      }
      if (g.audio.music && g.audio.musicVolume > 0 && this.state === 'idle') void this.load(ctx, this.music)
    } catch {
      /* 音声が利用できない環境でも経営は継続。 */
    } finally {
      this.notify()
    }
  }
  beep(effect: 'tap' | 'build' | 'cash' = 'tap') {
    if (!this.game.sound || !this.game.audio.effects || this.away) return
    const ctx = this.context
    if (!ctx || !this.effects) return
    const o = ctx.createOscillator(),
      v = ctx.createGain(),
      at = ctx.currentTime
    o.type = effect === 'build' ? 'triangle' : 'sine'
    const [from, to, duration] =
      effect === 'build' ? [165, 740, 0.15] : effect === 'cash' ? [1250, 1770, 0.11] : [540, 380, 0.055]
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + duration)
    v.gain.setValueAtTime(effect === 'cash' ? 0.025 : 0.065, at)
    v.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    o.connect(v)
    v.connect(this.effects)
    o.start(at)
    o.stop(at + duration)
  }
}
