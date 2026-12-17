import { distance, placeCrates } from './arena.js'
import { spawn, updateEnemy, type Enemy } from './enemies.js'
import { directions, entrySide, generate, seeded, type Relic, type Room } from './floor.js'
import type { Input } from './input.js'
import { finalists, prices, temperatures } from './offers.js'
import { burst, updateParticles, type Particle } from './particles.js'
import { createHero, updatePlayer } from './player.js'
import { advanceShot, type Shot } from './projectiles.js'

const bonuses: Relic[][] = [
  ['rapid', 'power', 'fan'],
  ['burn', 'frost'],
  ['life', 'storm'],
]
type Phase = 'play' | 'paused' | 'choice' | 'dead' | 'won'

export class Run {
  readonly seed: number
  readonly w: number
  readonly h: number
  readonly hero = createHero()
  readonly perks = new Map<Relic, number>()
  picks: number[] = []
  phase: Phase = 'play'
  auto = false
  elapsed = 0
  kills = 0
  map: Room[]
  cell: Room
  random: () => number
  foes: Enemy[] = []
  boss: Enemy | null = null
  shots: Shot[] = []
  particles: Particle[] = []
  firing: Input['fire']
  time = 0
  shake = 0
  private opened = -1

  constructor(
    seed: number,
    portrait = false,
    readonly sound: (event: string) => void = () => {},
  ) {
    this.seed = seed >>> 0
    this.w = portrait ? 264 : 400
    this.h = portrait ? 312 : 232
    this.map = generate(this.seed, this.floorIndex)
    this.cell = this.map[0]
    this.random = seeded(this.cell.seed)
    this.startRoom()
  }

  get floorIndex() {
    return this.picks.length
  }
  get boxes() {
    return this.cell.boxes
  }
  get hearts() {
    return this.cell.hearts
  }
  get complete() {
    return this.map.every(room => room.cleared)
  }
  get damage() {
    return (2 + this.level('power')) * (1 + 0.5 * this.level('burn'))
  }

  get product() {
    const [tier, mode, choice] = this.picks
    return choice === undefined ? null : finalists(tier, mode)[choice]
  }

  get choices() {
    const [tier, mode] = this.picks
    const items =
      this.floorIndex < 2 ? [prices, temperatures][this.floorIndex] : finalists(tier, mode)
    return items.map((item, i) => ({ item, id: bonuses[this.floorIndex][i] }))
  }

  level(id: Relic) {
    return this.perks.get(id) ?? 0
  }

  grant(id: Relic) {
    this.perks.set(id, this.level(id) + 1)
    if (id === 'life') {
      this.hero.max++
      this.hero.hp = this.hero.max
    }
  }

  take(index: number) {
    const reward = this.cell.rewards[index]
    if (this.phase !== 'play' || !this.cell.cleared || !reward) return
    this.grant(reward)
    this.cell.rewards = []
    burst(this.particles, this.hero, 'spark', 15)
    this.sound('heal')
  }

  ascend() {
    if (this.phase !== 'play' || !this.complete || this.boss) return false
    this.phase = 'choice'
    this.sound('choice')
    return true
  }

  choose(index: number) {
    if (this.phase !== 'choice') return
    const choice = this.choices[index]
    if (!choice) return
    this.grant(choice.id)
    this.picks.push(index)
    this.hero.hp = Math.min(this.hero.max, this.hero.hp + 1)
    this.nextFloor()
  }

  nextFloor() {
    this.map = generate(this.seed, this.floorIndex)
    this.enter(this.map[0])
  }

  canTravel(id: number) {
    return entrySide(this.map, this.cell, id) >= 0
  }

  travel(id: number) {
    if (this.phase !== 'play') return false
    const side = entrySide(this.map, this.cell, id)
    if (side < 0) return false
    this.enter(this.map[id], side)
    return true
  }

  private enter(cell: Room, side = -1) {
    this.cell = cell
    this.random = seeded(cell.seed)
    this.phase = 'play'
    this.time = 0
    this.shake = 0
    this.opened = -1
    this.foes = []
    this.shots = []
    this.particles = []
    this.boss = null
    this.firing = undefined
    this.startRoom(side)
  }

  private startRoom(side = -1) {
    const bossRoom = this.floorIndex === 3
    this.resetHero(bossRoom)
    if (side >= 0) this.arriveAtDoor(side)
    if (this.cell.cleared) return
    const pattern = this.cell.id ? this.cell.seed % 4 : 0
    placeCrates(this, pattern, bossRoom ? 2 : 4, this.random)
    spawn(this, this.cell.monsters)
    this.sound(bossRoom ? 'king' : 'start')
  }

  private resetHero(bossRoom: boolean) {
    Object.assign(this.hero, {
      x: this.w / 2,
      y: this.h / 2 + (bossRoom ? 66 : 8),
      cooldown: 0,
      dash: 0,
      immune: 0,
      shot: 0,
      moving: false,
      last: -Math.PI / 2,
    })
  }

  private arriveAtDoor(side: number) {
    const { x, y } = this.doors[side]
    const [dx, dy] = directions[side]
    this.hero.x = x - dx * 23
    this.hero.y = y - dy * 23
    this.hero.last = Math.atan2(-dy, -dx)
    if (dx) this.hero.facing = -dx
    this.sound('door')
  }

  hurt() {
    if (this.hero.immune > 0) return
    this.hero.hp--
    this.hero.immune = 1.12
    this.shake = 0.17
    burst(this.particles, this.hero, 'hurt')
    this.sound('hurt')
  }

  get loot() {
    if (!this.cell.cleared) return []
    // Leave both door-to-door lanes free so passing through doesn't pick for you.
    return this.cell.rewards.map((id, i) => ({
      id,
      x: this.w / 2 + (i ? 22 : -22),
      y: this.h / 2 + 28,
    }))
  }

  get doors() {
    return this.cell.exits.map((id, i) => ({
      id,
      x: this.w / 2 + directions[i][0] * (this.w / 2 - 23),
      y: this.h / 2 + 8.5 + directions[i][1] * (this.h / 2 - 30.5),
    }))
  }

  private explore(input: Input) {
    if (this.time - this.opened < 0.45) return
    if (!input.x && !input.y) return
    const item = this.loot.findIndex(drop => distance(this.hero, drop) < 14)
    if (item >= 0) this.take(item)
    const door = this.doors.find((door, i) => {
      const [dx, dy] = directions[i]
      const along = (door.x - this.hero.x) * dx + (door.y - this.hero.y) * dy
      const across = (door.x - this.hero.x) * dy - (door.y - this.hero.y) * dx
      return (
        door.id >= 0 &&
        along < 7 &&
        Math.abs(across) <= 16 &&
        dx * (input.x ?? 0) + dy * (input.y ?? 0) > 0
      )
    })
    if (door) this.travel(door.id)
  }

  private resolve(input: Input) {
    if (this.hero.hp <= 0) {
      this.phase = 'dead'
      this.sound('dead')
      return
    }
    if (this.cell.cleared) return this.explore(input)
    if (this.foes.length) return
    this.cell.cleared = true
    this.opened = this.time
    this.shots = []
    if (this.boss) this.phase = 'won'
    this.sound(this.boss ? 'won' : 'clear')
  }

  // Order matters: resolve all hits before deciding death, victory or travel.
  step(dt: number, input: Input = {}) {
    if (this.phase !== 'play') return
    this.elapsed += dt
    this.time += dt
    this.shake = Math.max(0, this.shake - dt)
    this.particles = updateParticles(this.particles, dt)
    updatePlayer(this, dt, input)
    for (const enemy of this.foes) updateEnemy(this, enemy, dt)
    for (const crate of this.boxes) crate.flash -= dt
    this.shots = this.shots.filter(shot => advanceShot(this, shot, dt))
    this.cell.boxes = this.boxes.filter(crate => crate.hp > 0)
    this.foes = this.foes.filter(enemy => enemy.hp > 0)
    this.resolve(input)
  }
}
