import type { Player } from 'plonkjs'
import type { Run } from '../../engine/game.js'
import { arrangement } from './mix.js'
import { theme } from './score.js'
import { Director } from './director.js'

type Mix = ReturnType<typeof arrangement>
type Sequencer = Pick<Player, 'playing' | 'step' | 'play' | 'stop' | 'layer' | 'tempo'>

export class Soundtrack {
  private previous?: Mix
  private cursor = 0
  private director?: Director
  private tempo = 0
  private beat = -1

  constructor(private readonly player: Sequencer) {}

  pause() {
    if (!this.player.playing) return
    this.cursor = Math.round(this.player.step)
    this.player.stop()
    this.previous = undefined
  }

  reset() {
    this.pause()
    this.cursor = 0
    this.director = undefined
    this.beat = -1
    this.tempo = 0
  }

  sync(run?: Run) {
    if (run?.phase === 'dead' || run?.phase === 'won') return this.reset()
    if (run?.phase === 'paused') return this.pause()
    const step = this.player.playing ? this.player.step : this.cursor
    const floor = run?.floorIndex ?? 0
    this.director ??= new Director(run?.seed ?? 0, floor)
    this.director.follow(step, floor)
    const mix = arrangement(run, this.director.current)
    this.crossfade(mix.layers, step)
    if (!this.player.playing) this.player.play(theme, { at: this.cursor, fade: 0.18 })
    this.glide(mix.tempo, Math.floor(step / 4))
    this.previous = mix
  }

  private glide(target: number, beat: number) {
    if (!this.previous) this.player.tempo(this.tempo || target)
    if (this.beat === beat) return
    this.beat = beat
    if (!this.tempo) this.tempo = target
    if (target === this.tempo) return
    const change = Math.max(-0.02, Math.min(0.02, target - this.tempo))
    this.tempo += change
    this.player.tempo(this.tempo)
  }

  private crossfade(layers: Record<string, number>, step: number) {
    const before: Record<string, number> | undefined = this.previous?.layers
    const secondsPerStep = 15 / (theme.bpm * (this.tempo || 1))
    const untilDownbeat = (16 - (step % 16)) * secondsPerStep
    const fade = before ? Math.min(0.38, untilDownbeat * 0.85) : 0.01
    for (const [id, gain] of Object.entries(layers)) {
      if (before?.[id] === gain) continue
      this.player.layer(id, gain, fade)
    }
  }
}
