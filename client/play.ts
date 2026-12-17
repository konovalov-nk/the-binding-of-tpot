import { Game, type Draw, type Scene } from '@debuffjp/core'
import type { Run } from '../engine/game.js'
import { tick, type Input } from '../engine/input.js'

export const clock = { step: tick, maxFrame: 0.1 }

export function playScene(
  run: Run,
  input: () => Input,
  paint: (draw: Draw, reduced: boolean) => void,
): Scene {
  return {
    id: 'play',
    update(dt) {
      if (run.phase === 'play') run.step(dt, { ...input(), auto: run.auto })
    },
    render(draw, _alpha, game) {
      paint(draw, game.reducedMotion)
    },
    inspect() {
      return {
        seed: run.seed,
        phase: run.phase,
        floor: run.floorIndex,
        room: run.cell.id,
        cleared: run.map.filter(room => room.cleared).length,
        hero: { ...run.hero },
        enemies: run.foes.length,
        kills: run.kills,
        perks: Object.fromEntries(run.perks),
      }
    },
  }
}

export function createGame(canvas: HTMLCanvasElement, run: Run, scene: Scene, onFrame: () => void) {
  const game = new Game({
    canvas,
    width: run.w,
    height: run.h,
    seed: run.seed,
    clock,
    scale: 'none',
    pixelArt: true,
    renderer: '2d',
    background: '#100e24',
    splash: false,
  })
  game.add(scene).go(scene.id)
  game.hooks.afterRender(() => {
    if (game.isStarted) onFrame()
  })
  return game
}
