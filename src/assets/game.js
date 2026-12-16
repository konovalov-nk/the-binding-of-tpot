import { finalists, prices, temperatures } from './offers.js'
import { directions, entrySide, generate, seeded, stats } from './engine/floor.js'

export const dashDelay = 1.35
const circle = Math.PI * 2
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)

const bonuses = [['rapid','power','fan'], ['burn','frost'], ['life','storm']]

// All decisions that affect a run use its seed. Particles and audio don't touch this stream.
export class Run {
  constructor(seed, portrait = false, sound = () => {}) {
    this.seed = seed >>> 0
    this.w = portrait ? 264 : 400
    this.h = portrait ? 312 : 232
    this.sound = sound
    this.hero = { hp: 5, max: 5, r: 8, facing: -1 }
    this.elapsed = 0
    this.kills = 0
    this.picks = []
    this.perks = new Map()
    this.nextFloor()
  }

  get room() { return this.picks.length }
  get product() {
    const [tier, mode, choice] = this.picks
    return choice === undefined ? null : finalists(tier, mode)[choice]
  }
  get choices() {
    const items = this.room === 0 ? prices : this.room === 1 ? temperatures : finalists(...this.picks)
    return items.map((item, i) => ({ item, id: bonuses[this.room][i] }))
  }
  level(id) { return this.perks.get(id) || 0 }
  grant(id) {
    this.perks.set(id, this.level(id) + 1)
    if (id === 'life') this.hero.hp = ++this.hero.max
  }
  take(i) {
    if (this.phase !== 'play' || !this.cell.cleared || !this.cell.rewards[i]) return
    this.grant(this.cell.rewards[i])
    this.cell.rewards = []
    this.burst(this.hero, 15, 15)
    this.sound('heal')
  }
  get complete() { return this.map.every(c => c.cleared) }
  ascend() {
    if (this.phase !== 'play' || !this.complete || this.boss) return false
    this.phase = 'choice'
    this.sound('choice')
    return true
  }
  choose(index) {
    if (this.phase !== 'choice' || !this.choices[index]) return
    const { id } = this.choices[index]
    this.grant(id)
    this.picks.push(index)
    const p = this.hero
    p.hp = Math.min(p.max, p.hp + 1)
    this.nextFloor()
  }
  nextFloor() {
    this.map = generate(this.seed, this.room)
    this.enter(this.map[0])
  }
  canTravel(id) {
    return entrySide(this.map,this.cell,id) >= 0
  }
  travel(id) {
    if (this.phase !== 'play') return false
    const side = entrySide(this.map,this.cell,id)
    if (side < 0) return false
    this.enter(this.map[id],side)
    return true
  }
  enter(cell,side = -1) {
    this.cell = cell
    this.random = seeded(cell.seed)
    this.phase = 'play'
    this.time = this.shake = 0
    this.opened = -1
    this.foes = []
    this.shots = []
    this.boxes = cell.boxes ??= []
    this.particles = []
    this.hearts = cell.hearts ??= []
    this.boss = null
    this.firing = null
    Object.assign(this.hero, {
      x: this.w / 2, y: this.h / 2 + (this.room === 3 ? 66 : 8),
      cooldown: 0, dash: 0, immune: 0, shot: 0, moving: false, last: -Math.PI / 2,
    })
    if (side >= 0) {
      const {x,y} = this.doors[side]
      const [dx,dy] = directions[side]
      this.hero.x = x - dx * 23
      this.hero.y = y - dy * 23
      this.hero.last = Math.atan2(-dy,-dx)
      if (dx) this.hero.facing = -dx
      this.sound('door')
    }
    if (cell.cleared) return
    this.placeCrates()
    this.spawn(cell.monsters)
    this.sound(this.room === 3 ? 'king' : 'start')
  }
  placeCrates() {
    // Keep the central cross clear between all four doorways.
    const pattern = this.cell.id ? this.cell.seed % 4 : 0
    const count = this.room === 3 ? 2 : 4
    for (let i = 0; i < count; i++) {
      const crate = this.cratePosition(i,pattern)
      if (pattern === 3 && (i===1 || i===2)) continue
      if (pattern === 3) this.boxes.push({...crate, x: crate.x + (i ? -25 : 25)})
      this.boxes.push(crate)
    }
  }
  cratePosition(i,pattern) {
    let x = this.w * (.22 + this.random() * .11)
    let y = this.h * (.28 + this.random() * .12)
    if (pattern === 1) x = this.w / 2 - 48
    if (pattern === 2) y = this.h / 2 - 24
    if (pattern === 3) x = Math.min(x,this.w/2 - 71)
    return { x: i % 2 ? this.w - x : x, y: i < 2 ? y : this.h - y + 14, r: 12, hp: 6, flash: 0 }
  }
  spawn(types) {
    const start = this.random() * circle
    types.forEach((type, i) => {
      const a = start + i * circle / types.length
      const enemy = {
        ...stats[type], max: stats[type].hp, type, flash: 0, slow: 0, warning: 0, charge: 0,
        wait: .75 + this.random() * .85, born: .55, move: a, pattern: 0, stage: 0,
      }
      if (type !== 'king') enemy.hp = enemy.max = enemy.hp + this.room * 3
      for (let j = 0; j < 50; j++) {
        const t = a + j * 2.4
        enemy.x = this.w / 2 + Math.cos(t) * (this.w / 2 - 35)
        enemy.y = this.h / 2 + 8 + Math.sin(t) * (this.h / 2 - 47)
        if (distance(enemy, this.hero) > 68 && [...this.foes, ...this.boxes].every(e => distance(enemy, e) > 26)) break
      }
      if (type === 'king') {
        enemy.x = this.w / 2
        enemy.y = 63
        this.boss = enemy
      }
      this.foes.push(enemy)
    })
  }
  burst(target, kind, number = 7) {
    for (let i = 0; i < number; i++) {
      const a = Math.random() * circle, v = 12 + Math.random() * 60
      this.particles.push({
        x: target.x, y: target.y, kind, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: .12 + Math.random() * .27,
      })
    }
  }
  move(body, dx, dy) {
    const r = body.r
    body.x += dx
    body.y += dy
    for (const b of this.boxes) {
      const overlap = r + b.r - distance(b, body)
      if (overlap <= 0) continue
      const a = angle(b, body)
      body.x += Math.cos(a) * overlap
      body.y += Math.sin(a) * overlap
    }
    body.x = clamp(body.x, 15 + r, this.w - 15 - r)
    body.y = clamp(body.y, 31 + r, this.h - 14 - r)
  }
  fire(from, a, speed, damage = 1) {
    const friendly = from === this.hero
    this.shots.push({ x: from.x, y: from.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      friendly, damage, r: friendly ? 4 : 4.5, hits: new Set() })
  }
  radial(from, count, speed, offset) {
    for (let i = 0; i < count; i++) this.fire(from, i * circle / count + offset, speed, from === this.hero ? this.damage : 1)
  }
  get damage() { return (2 + this.level('power')) * (1 + .5 * this.level('burn')) }
  player(dt, input) {
    const p = this.hero
    const { x = 0, y = 0, dash } = input
    const len = Math.hypot(x, y)
    p.cooldown = Math.max(0, p.cooldown - dt)
    p.immune -= dt
    p.shot -= dt
    p.dash -= dt
    p.moving = len > 0
    if (len) p.last = Math.atan2(y, x)
    if (dash && !p.cooldown) {
      p.dash = .15
      p.immune = Math.max(p.immune, .32)
      p.direction = p.last
      p.cooldown = dashDelay
      this.sound('dash')
      if (this.level('storm')) this.radial(p, 8 + 6 * this.level('storm'), 188, this.time)
    }
    if (p.dash > 0) {
      this.burst(p, 9, 2)
      this.move(p, Math.cos(p.direction) * 367 * dt, Math.sin(p.direction) * 367 * dt)
    } else if (p.moving) {
      const step = (88 + 10 * this.level('speed')) * dt / len
      this.move(p, x * step, y * step)
    }
    this.shoot(input)
    this.cell.hearts = this.hearts = this.hearts.filter(h => {
      if (distance(p, h) > 17 || p.hp === p.max) return true
      p.hp++
      this.burst(p, 12, 4)
      this.sound('heal')
      return false
    })
  }
  target({fire, aim, auto}) {
    const p = this.hero
    if (fire) return { x: p.x + fire[0], y: p.y + fire[1] }
    if (aim || !auto) return aim
    return this.foes.filter(e => e.born <= 0).sort((a,b) => distance(p,a) - distance(p,b))[0]
  }
  shoot(input) {
    this.firing = input.fire
    const p = this.hero, target = this.target(input)
    if (!target) {
      if (input.x) p.facing = Math.sign(input.x)
      return
    }
    p.facing = Math.sign(target.x - p.x) || p.facing
    if (p.shot > 0) return
    const a = angle(p, target)
    this.fire(p, a, 236, this.damage)
    for (let i = 1; i <= this.level('fan'); i++) {
      this.fire(p, a + i * .2, 236, this.damage * .6)
      this.fire(p, a - i * .2, 236, this.damage * .6)
    }
    p.shot = .245 / (1 + .35 * this.level('rapid'))
    this.sound('drop')
  }
  hurt() {
    const p = this.hero
    if (p.immune > 0) return
    p.hp--
    p.immune = 1.12
    this.shake = .17
    this.burst(p, 10)
    this.sound('hurt')
  }
  king(e, a) {
    if (e.stage < 2 && e.hp <= stats.king.hp * (2 - e.stage) / 3) {
      this.spawn(e.stage++ === 0 ? ['bean', 'sugar'] : ['washer', 'berry'])
    }
    if (e.wait > 0) return
    if (e.pattern++ % 3 === 2) {
      for (let i = -2; i <= 2; i++) this.fire(e, a + i * .24, 97)
    } else {
      this.radial(e, 10 + e.stage, 57 + 6 * e.stage, a + e.pattern * .13)
    }
    this.sound('volley')
    e.wait = 1.66 - e.stage * .18
  }
  attack(e, a) {
    if (e.wait > 0) return
    switch (e.type) {
      case 'tea':
        this.fire(e, a, 93)
        e.wait = 1.65
        break
      case 'bean':
        // Espresso double shot, retarget between shots.
        this.fire(e, a, 128)
        e.wait = e.pattern++ % 2 ? 2.25 : .21
        break
      case 'washer':
        for (let i = -2; i <= 2; i++) this.fire(e, a + .31 * i, 82)
        e.wait = 2.35
        break
      case 'scale':
        this.radial(e, 8, 63, e.pattern++ * Math.PI / 8)
        e.wait = 2.65
        break
      default: return
    }
    this.sound(e.type)
  }
  charge(e, dt, a) {
    if (e.charge > 0) {
      e.charge -= dt
      return [e.move, 190]
    }
    if (e.warning > 0) {
      e.warning -= dt
      if (e.warning <= 0) e.charge = .54
      return [a, 0]
    }
    if (e.wait <= 0) {
      e.move = a
      e.warning = .58
      e.wait = 2.65
      this.sound('berry')
    }
    return [a, e.speed]
  }
  steer(e,dt) {
    let a = angle(e, this.hero)
    if (e.type === 'berry') return this.charge(e, dt, a)
    if (e.type === 'king') this.king(e, a)
    else this.attack(e,a)
    if (e.type === 'tea' && distance(e,this.hero) < 110) a += Math.PI * .62
    if (e.type === 'bean') a += Math.sin(this.time * 3) * 1.2
    return [a, e.speed]
  }
  enemy(e, dt) {
    e.flash -= dt
    e.born -= dt
    if (e.born > 0) return
    const p = this.hero
    e.slow -= dt
    e.wait -= dt
    let [a, speed] = this.steer(e,dt)
    if (e.slow > 0) speed *= .42
    for (const other of this.foes) {
      if (other !== e && distance(other, e) < other.r + e.r + 1) {
        const dir = angle(other, e)
        this.move(e, Math.cos(dir) * dt * 25, Math.sin(dir) * dt * 25)
      }
    }
    this.move(e, Math.cos(a) * speed * dt, Math.sin(a) * speed * dt)
    if (distance(e, p) < e.r + p.r) this.hurt()
  }
  fly(b, dt) {
    b.x += b.vx * dt
    b.y += b.vy * dt
    if (b.x < 14 || b.x > this.w - 14 || b.y < 30 || b.y > this.h - 14) return false
    const hit = e => e.hp > 0 && distance(b, e) < e.r + b.r
    const box = this.boxes.find(hit)
    if (!box && !b.friendly) {
      if (!hit(this.hero)) return true
      this.hurt()
      return false
    }
    const e = box || this.foes.find(o => !b.hits.has(o) && o.born <= 0 && hit(o))
    if (!e) return true
    this.damageTarget(e,b,box)
    b.hits.add(e)
    return !box && b.hits.size <= this.level('pierce')
  }
  damageTarget(e,b,box) {
    e.flash = .09
    e.hp -= b.damage
    if (this.level('frost')) e.slow = .8 * this.level('frost')
    if (e.hp <= 0) {
      if (!box) this.kills++
      if (this.random() < (box ? .52 : .06) && this.hearts.length < 2) this.hearts.push({ x: e.x, y: e.y })
      this.burst(e, 11, 12)
      this.sound('pop')
    } else this.burst(b, 15, 3)
  }
  get loot() {
    if (!this.cell.cleared) return []
    // Leave both door-to-door lanes free so passing through doesn't pick for you.
    return this.cell.rewards.map((id,i) => ({ id, x: this.w / 2 + (i ? 22 : -22), y: this.h / 2 + 28 }))
  }
  get doors() {
    return this.cell.exits.map((id,i) => ({
      id, x: this.w / 2 + directions[i][0] * (this.w / 2 - 23),
      y: this.h / 2 + 8.5 + directions[i][1] * (this.h / 2 - 30.5),
    }))
  }
  explore(input) {
    if (this.time - this.opened < .45) return
    if (!input.x && !input.y) return
    const item = this.loot.findIndex(o => distance(this.hero,o) < 14)
    if (item >= 0) this.take(item)
    const door = this.doors.find((d,i) => {
      const [dx,dy] = directions[i]
      const along = (d.x-this.hero.x)*dx + (d.y-this.hero.y)*dy
      const across = (d.x-this.hero.x)*dy - (d.y-this.hero.y)*dx
      return d.id >= 0 && along < 7 && Math.abs(across) <= 16 &&
        dx * (input.x || 0) + dy * (input.y || 0) > 0
    })
    if (door) this.travel(door.id)
  }
  resolve(input) {
    if (this.hero.hp <= 0) {
      this.phase = 'dead'
      this.sound('dead')
    } else if (this.cell.cleared) this.explore(input)
    else if (!this.foes.length) {
      this.cell.cleared = true
      this.opened = this.time
      this.shots = []
      if (this.boss) this.phase = 'won'
      this.sound(this.boss ? 'won' : 'clear')
    }
  }
  step(dt, input = {}) {
    if (this.phase !== 'play') return
    this.elapsed += dt
    this.time += dt
    this.shake = Math.max(0, this.shake - dt)
    this.particles = this.particles.filter(p => {
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.life -= dt
      return p.life > 0
    })
    this.player(dt, input)
    for (const e of this.foes) this.enemy(e, dt)
    for (const b of this.boxes) b.flash -= dt
    this.shots = this.shots.filter(b => this.fly(b, dt))
    this.cell.boxes = this.boxes = this.boxes.filter(b => b.hp > 0)
    this.foes = this.foes.filter(e => e.hp > 0)
    this.resolve(input)
  }
}
