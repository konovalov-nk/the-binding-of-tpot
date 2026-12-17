import { circle, distance, type Body, type Crate } from './arena.js'
import type { Enemy } from './enemies.js'
import type { Run } from './game.js'
import { burst } from './particles.js'

export interface Shot extends Body {
  vx: number
  vy: number
  damage: number
  friendly: boolean
  hits: Set<Enemy>
}

export function fire(run: Run, from: Body, direction: number, speed: number, damage = 1) {
  const friendly = from === run.hero
  run.shots.push({
    x: from.x,
    y: from.y,
    vx: Math.cos(direction) * speed,
    vy: Math.sin(direction) * speed,
    friendly,
    damage,
    r: friendly ? 4 : 4.5,
    hits: new Set(),
  })
}

export function radial(run: Run, from: Body, count: number, speed: number, offset: number) {
  const damage = from === run.hero ? run.damage : 1
  for (let i = 0; i < count; i++) fire(run, from, (i * circle) / count + offset, speed, damage)
}

function damageTarget(run: Run, target: Enemy | Crate, shot: Shot) {
  target.flash = 0.09
  target.hp -= shot.damage
  const enemy = 'type' in target
  if (enemy && run.level('frost')) target.slow = 0.8 * run.level('frost')
  if (target.hp > 0) {
    burst(run.particles, shot, 'spark', 3)
    return
  }
  if (enemy) run.kills++
  dropHeart(run, target, enemy ? 0.06 : 0.52)
  burst(run.particles, target, 'impact', 12)
  run.sound('pop')
}

function dropHeart(run: Run, target: Body, heartChance: number) {
  if (run.random() < heartChance && run.hearts.length < 2) {
    run.hearts.push({ x: target.x, y: target.y })
  }
}

// Return true while the shot is still in flight. Crates block both sides.
export function advanceShot(run: Run, shot: Shot, dt: number): boolean {
  shot.x += shot.vx * dt
  shot.y += shot.vy * dt
  if (shot.x < 14 || shot.x > run.w - 14 || shot.y < 30 || shot.y > run.h - 14) return false

  const hit = (body: Body & { hp: number }) => body.hp > 0 && distance(shot, body) < body.r + shot.r
  const crate = run.boxes.find(hit)
  if (crate) {
    damageTarget(run, crate, shot)
    return false
  }
  if (!shot.friendly) {
    if (!hit(run.hero)) return true
    run.hurt()
    return false
  }
  return hitEnemy(run, shot, hit)
}

function hitEnemy(run: Run, shot: Shot, hit: (enemy: Enemy) => boolean) {
  const enemy = run.foes.find(foe => !shot.hits.has(foe) && foe.born <= 0 && hit(foe))
  if (!enemy) return true
  damageTarget(run, enemy, shot)
  shot.hits.add(enemy)
  return shot.hits.size <= run.level('pierce')
}
