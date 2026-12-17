import type { Random } from './floor.js'

export interface Point {
  x: number
  y: number
}
export interface Body extends Point {
  r: number
}
export interface Crate extends Body {
  hp: number
  flash: number
}
interface Arena {
  w: number
  h: number
  boxes: Crate[]
}

export const circle = Math.PI * 2
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const angle = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x)
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function move(arena: Arena, body: Body, dx: number, dy: number) {
  body.x += dx
  body.y += dy
  for (const crate of arena.boxes) {
    const overlap = body.r + crate.r - distance(crate, body)
    if (overlap <= 0) continue
    const away = angle(crate, body)
    body.x += Math.cos(away) * overlap
    body.y += Math.sin(away) * overlap
  }
  body.x = clamp(body.x, 15 + body.r, arena.w - 15 - body.r)
  body.y = clamp(body.y, 31 + body.r, arena.h - 14 - body.r)
}

// Draw two random values per quadrant, even if a pattern overrides a coordinate.
// Enemy placement uses the same stream and must stay reproducible.
function cratePosition({ w, h }: Arena, index: number, pattern: number, random: Random): Crate {
  let x = w * (0.22 + random() * 0.11)
  let y = h * (0.28 + random() * 0.12)
  if (pattern === 1) x = w / 2 - 48
  if (pattern === 2) y = h / 2 - 24
  if (pattern === 3) x = Math.min(x, w / 2 - 71)
  return { x: index % 2 ? w - x : x, y: index < 2 ? y : h - y + 14, r: 12, hp: 6, flash: 0 }
}

function pairedCrates(crate: Crate, quadrant: number): Crate[] {
  if (quadrant === 1 || quadrant === 2) return []
  const offset = quadrant === 0 ? 25 : -25
  return [{ ...crate, x: crate.x + offset }, crate]
}

// Leave the two door-to-door lanes clear in every pattern.
export function placeCrates(arena: Arena, pattern: number, count: number, random: Random) {
  for (let i = 0; i < count; i++) {
    const crate = cratePosition(arena, i, pattern, random)
    if (pattern === 3) arena.boxes.push(...pairedCrates(crate, i))
    else arena.boxes.push(crate)
  }
}
