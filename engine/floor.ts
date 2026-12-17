import type { Crate, Point } from './arena.js'

export type Random = () => number
export function seeded(seed: number): Random {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const
export const relics = [
  'fan',
  'power',
  'rapid',
  'frost',
  'storm',
  'life',
  'speed',
  'pierce',
] as const
export type Relic = (typeof relics)[number] | 'burn'
export const stats = {
  sugar: { hp: 6, speed: 37, r: 8 },
  tea: { hp: 8, speed: 23, r: 9 },
  berry: { hp: 11, speed: 27, r: 10 },
  bean: { hp: 9, speed: 29, r: 9 },
  scale: { hp: 12, speed: 19, r: 10 },
  washer: { hp: 16, speed: 15, r: 12 },
  king: { hp: 278, speed: 21, r: 17 },
}
export type Monster = keyof typeof stats
export interface Room extends Point {
  id: number
  exits: number[]
  monsters: Monster[]
  rewards: Relic[]
  boxes: Crate[]
  hearts: Point[]
  cleared: boolean
  seed: number
}
const pick = <T>(rng: Random, list: readonly T[]): T => list[Math.floor(rng() * list.length)]
function encounter(rng: Random, floor: number, id: number): Monster[] {
  if (floor === 3) return ['king']
  const pool: Monster[] = ['sugar', 'tea', 'berry', 'bean']
  if (floor > 0) pool.push('scale', 'washer')
  const group: Monster[] = [
    pick(rng, ['sugar', 'berry'] as const),
    pick(rng, ['tea', 'bean'] as const),
  ]
  while (group.length < 3 + floor + (id % 2)) {
    const type = pick(rng, pool)
    group.push(type)
    if (type === 'washer' || type === 'scale') pool.splice(pool.indexOf(type), 1)
  }
  return group
}
function neighbors(p: Point) {
  return directions.map(([x, y]) => ({ x: p.x + x, y: p.y + y }))
}
const same = (p: Point, q: Point) => p.x === q.x && p.y === q.y

// Begin with a circuit, then grow branches. Keep a dead end for backtracking
// and a compact footprint so the whole map remains tappable on a phone.
function layout(rng: Random, floor: number): Point[] {
  const cells = [{ x: 0, y: 0 }]
  if (floor === 3) return cells
  const count = [6, 8, 10][floor]
  const side = Math.floor(rng() * 4)
  const [x, y] = directions[side]
  const [dx, dy] = directions[(side + 1) % 4]
  cells.push({ x, y }, { x: x + dx, y: y + dy }, { x: dx, y: dy })
  while (cells.length < count) {
    cells.push(nextCell(cells, cells.length === count - 1, rng))
  }
  return cells
}

function nextCell(cells: Point[], last: boolean, rng: Random) {
  const occupied = (p: Point) => cells.some(c => same(p, c))
  const frontier = cells.flatMap(neighbors).filter(p => !occupied(p))
  const tips = frontier.filter(p => neighbors(p).filter(occupied).length === 1)
  const candidates = last || rng() < 0.6 ? tips : frontier
  const compact = candidates.filter(p =>
    cells.every(c => Math.abs(c.x - p.x) < 5 && Math.abs(c.y - p.y) < 5),
  )
  return pick(rng, compact.length ? compact : candidates)
}

// For a map shortcut, use the last door of the shortest cleared route.
// An unexplored room may only be entered directly from a neighbour.
export function entrySide(rooms: Room[], start: Room, target: number): number {
  if (!start.cleared || !rooms[target] || target === start.id) return -1
  const destination = rooms[target]
  if (start.exits.includes(target)) return destination.exits.indexOf(start.id)
  if (!destination.cleared) return -1

  return clearedRouteEntry(rooms, start, destination)
}

function clearedRouteEntry(rooms: Room[], start: Room, destination: Room) {
  const queue = new Set([start])
  for (const cell of queue) {
    if (cell.exits.includes(destination.id)) return destination.exits.indexOf(cell.id)
    const neighbors = cell.exits.map(id => rooms[id]).filter(room => room?.cleared)
    for (const neighbor of neighbors) queue.add(neighbor)
  }
  return -1
}

export function generate(seed: number, floor: number): Room[] {
  const rng = seeded(seed ^ Math.imul(floor + 1, 0x9e3779b9))
  const positions = layout(
    seeded(Math.imul(seed + 1, 0x85ebca6b) ^ Math.imul(floor, 0x27d4eb2d)),
    floor,
  )
  return positions.map((pos, id) => {
    const first = pick(rng, relics)
    return {
      ...pos,
      id,
      seed: Math.floor(rng() * 2 ** 32),
      cleared: false,
      boxes: [],
      hearts: [],
      exits: neighbors(pos).map(p => positions.findIndex(r => same(p, r))),
      monsters: encounter(rng, floor, id),
      rewards:
        floor === 3 ? [] : [first, pick<Relic>(rng, [...relics.filter(r => r !== first), 'burn'])],
    }
  })
}
