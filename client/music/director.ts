import { seeded } from '../../engine/floor.js'
import { homes, type Reel } from './reels.js'

const stepsPerBar = 16
const phraseBars = 4
const changeChance = [0.3, 0.7, 1]

// Listen to plonk's position, not simulation ticks: tempo, pause, slow frames
// and visiting a previous room must not count as extra passes through a phrase.
export class Director {
  private readonly random: () => number
  private lastPickup = -1
  private nextCheck = phraseBars
  private repeats = 0
  private nextEpisode?: Reel
  private home: Reel
  current: Reel

  constructor(seed: number, floor: number) {
    this.random = seeded(Math.imul(seed ^ 0x7472616d, 0x9e3779b1))
    this.current = this.home = homes[floor]
  }

  follow(step: number, floor: number) {
    const bar = Math.floor(step / stepsPerBar)
    const position = step % stepsPerBar
    // Enter early in the pickup. If a frame was dropped, wait for the next
    // pickup rather than cutting across the new downbeat.
    if (position < 12 || position >= 14 || bar === this.lastPickup) return
    this.lastPickup = bar
    const nextBar = bar + 1
    if (homes[floor] !== this.home) {
      this.home = homes[floor]
      return this.switchTo(this.home, nextBar)
    }
    if (nextBar >= this.nextCheck) this.considerChange(nextBar)
  }

  private considerChange(bar: number) {
    if (this.random() >= changeChance[this.repeats]) {
      this.repeats++
      this.nextCheck = bar + phraseBars
      return
    }
    // Leave the home progression for a contrasting episode, then bring it back.
    this.switchTo(this.current === this.home ? this.drawEpisode() : this.home, bar)
  }

  // Shuffle in pairs so even a long run of identical rolls visits both episodes.
  private drawEpisode(): Reel {
    if (this.nextEpisode) {
      const selected = this.nextEpisode
      this.nextEpisode = undefined
      return selected
    }
    const rainFirst = this.random() < 0.5
    this.nextEpisode = rainFirst ? 'lanterns' : 'rain'
    return rainFirst ? 'rain' : 'lanterns'
  }

  private switchTo(reel: Reel, bar: number) {
    this.current = reel
    this.nextCheck = bar + phraseBars
    this.repeats = 0
  }
}
