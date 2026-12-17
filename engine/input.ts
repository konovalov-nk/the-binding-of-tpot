import { directions } from './floor.js'
import type { Point } from './arena.js'

export interface Input {
  x?: number
  y?: number
  dash?: boolean
  aim?: Point | null
  fire?: readonly [number, number]
  auto?: boolean
}

const arrows = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
export function controls(keys: Set<string>) {
  // Set preserves press order, so releasing the newest arrow restores the previous one.
  let face = -1
  for (const code of keys) {
    if (arrows.includes(code)) face = arrows.indexOf(code)
  }
  return {
    x: Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
    y: Number(keys.has('KeyS')) - Number(keys.has('KeyW')),
    fire: directions[face],
  }
}
export function cardinal(x: number, y: number) {
  if (Math.hypot(x, y) < 4) return undefined
  if (Math.abs(x) > Math.abs(y)) return directions[x > 0 ? 1 : 3]
  return directions[y > 0 ? 2 : 0]
}
export const tick = 1 / 60
export function advance(lag: number, seconds: number, step: () => void) {
  lag += Math.max(0, Math.min(0.1, seconds))
  while (lag >= tick) {
    step()
    lag -= tick
  }
  return lag
}
