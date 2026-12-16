export type Random = () => number
export function seeded(seed: number): Random {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const directions = [[0,-1],[1,0],[0,1],[-1,0]] as const
export const relics = ['fan','power','rapid','frost','storm','life','speed','pierce'] as const
type Relic = typeof relics[number] | 'burn'
export const stats = {
  sugar: { hp: 6, speed: 37, r: 8 },
  tea: { hp: 8, speed: 23, r: 9 },
  berry: { hp: 11, speed: 27, r: 10 },
  bean: { hp: 9, speed: 29, r: 9 },
  scale: { hp: 12, speed: 19, r: 10 },
  washer: { hp: 16, speed: 15, r: 12 },
  king: { hp: 278, speed: 21, r: 17 },
}
type Monster = keyof typeof stats
interface Point { x: number; y: number }
export interface Room extends Point {
  id: number
  exits: number[]
  monsters: Monster[]
  rewards: Relic[]
  cleared: boolean
  seed: number
}
const pick = <T>(rng: Random, list: readonly T[]): T => list[Math.floor(rng() * list.length)]
function encounter(rng: Random, floor: number, id: number): Monster[] {
  if (floor === 3) return ['king']
  const pool: Monster[] = ['sugar','tea','berry','bean']
  if (floor > 0) pool.push('scale','washer')
  const group: Monster[] = [pick(rng, ['sugar','berry'] as const), pick(rng, ['tea','bean'] as const)]
  while (group.length < 3 + floor + id % 2) {
    const type = pick(rng, pool)
    group.push(type)
    if (type === 'washer' || type === 'scale') pool.splice(pool.indexOf(type), 1)
  }
  return group
}
function neighbors(p: Point) {
  return directions.map(([x,y]) => ({ x: p.x + x, y: p.y + y }))
}
const same = (p: Point, q: Point) => p.x === q.x && p.y === q.y

// Grow outwards from the connected frontier. Touching cells always share a door.
export function generate(seed: number, floor: number): Room[] {
  const rng = seeded(seed ^ Math.imul(floor + 1, 0x9e3779b9))
  const rooms: Room[] = []
  const count = floor === 3 ? 1 : 3 + floor
  for (let id = 0; id < count; id++) {
    const frontier = rooms.flatMap(neighbors).filter(p => !rooms.some(r => same(p,r)))
    const pos = id ? pick(rng, frontier) : {x: 0, y: 0}
    const first = pick(rng, relics)
    rooms.push({
      ...pos, id, seed: Math.floor(rng() * 2 ** 32), cleared: false, exits: [],
      monsters: encounter(rng, floor, id),
      rewards: floor === 3 ? [] : [first, pick<Relic>(rng, [...relics.filter(r => r !== first), 'burn'])],
    })
  }
  for (const room of rooms) {
    room.exits = neighbors(room).map(p => rooms.findIndex(r => same(r,p)))
  }
  return rooms
}
