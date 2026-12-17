import type { Run } from '../../engine/game.js'
import type { Relic } from '../../engine/floor.js'

// A duplicate strengthens its voice, never adds another oscillator to the chord.
function buffs(run?: Run) {
  const gain = (id: Relic) => {
    const level = run?.level(id) ?? 0
    return level / (level + 0.8)
  }
  return {
    fan: gain('fan'),
    power: gain('power'),
    rapid: gain('rapid'),
    frost: gain('frost'),
    storm: gain('storm'),
    life: gain('life'),
    speed: gain('speed'),
    pierce: gain('pierce'),
    burn: gain('burn'),
  }
}

export function arrangement(run?: Run) {
  const layers = buffs(run)
  if (!run)
    return {
      tempo: 0.82,
      layers: {
        ...layers,
        lead: 0.72,
        bass: 0.38,
        kick: 0,
        pulse: 0,
        steam: 0,
        snare: 0,
        march: 0,
      },
    }
  const floor = run.floorIndex
  const progress = run.map.filter(room => room.cleared).length / run.map.length
  const danger = 1 - Math.max(0, run.hero.hp) / run.hero.max
  const tempo = [0.94, 1, 1.06, 1.16][floor] + 0.06 * progress + 0.1 * danger + 0.06 * layers.speed
  return {
    tempo,
    layers: {
      ...layers,
      lead: 1 - 0.35 * danger,
      bass: 0.82,
      kick: 0.46 + 0.36 * progress,
      pulse: danger ** 1.5,
      steam: 0.12 + 0.68 * progress,
      snare: [0, 0.38, 0.68, 0.88][floor],
      march: floor === 3 ? 0.95 : 0,
    },
  }
}
