import type { Player } from 'plonkjs'
import type { Run } from '../../engine/game.js'
import { arrangement } from './mix.js'
import { theme } from './score.js'

type Mix = ReturnType<typeof arrangement>
type Sequencer = Pick<Player, 'playing' | 'step' | 'play' | 'stop' | 'layer' | 'tempo'>

export class Soundtrack {
  private previous?: Mix
  private cursor = 0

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
  }

  sync(run?: Run) {
    if (run?.phase === 'dead' || run?.phase === 'won') return this.reset()
    if (run?.phase === 'paused') return this.pause()
    const mix = arrangement(run)
    this.crossfade(mix.layers)
    if (!this.player.playing) this.player.play(theme, { at: this.cursor, fade: 0.18 })
    if (this.previous?.tempo !== mix.tempo) this.player.tempo(mix.tempo)
    this.previous = mix
  }

  private crossfade(layers: Mix['layers']) {
    for (const id of Object.keys(layers) as (keyof Mix['layers'])[]) {
      if (this.previous?.layers[id] === layers[id]) continue
      this.player.layer(id, layers[id], this.previous ? 0.32 : 0.01)
    }
  }
}
