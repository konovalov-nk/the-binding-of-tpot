import { angle, distance, move } from './arena.js'
import type { Run } from './game.js'
import type { Input } from './input.js'
import { burst } from './particles.js'
import { fire, radial } from './projectiles.js'

export const dashDelay = 1.35

export function createHero() {
  return {
    x: 0,
    y: 0,
    hp: 5,
    max: 5,
    r: 8,
    facing: -1,
    cooldown: 0,
    dash: 0,
    immune: 0,
    shot: 0,
    moving: false,
    last: -Math.PI / 2,
    direction: 0,
  }
}

function startDash(run: Run) {
  const hero = run.hero
  hero.dash = 0.15
  hero.immune = Math.max(hero.immune, 0.32)
  hero.direction = hero.last
  hero.cooldown = dashDelay
  run.sound('dash')
  const storm = run.level('storm')
  if (storm) radial(run, hero, 8 + 6 * storm, 188, run.time)
}

function movePlayer(run: Run, dt: number, { x = 0, y = 0, dash }: Input) {
  const hero = run.hero
  const length = Math.hypot(x, y)
  hero.moving = length > 0
  if (length) hero.last = Math.atan2(y, x)
  if (dash && !hero.cooldown) startDash(run)
  if (hero.dash > 0) {
    burst(run.particles, hero, 'dash', 2)
    move(run, hero, Math.cos(hero.direction) * 367 * dt, Math.sin(hero.direction) * 367 * dt)
  } else if (hero.moving) {
    const step = ((88 + 10 * run.level('speed')) * dt) / length
    move(run, hero, x * step, y * step)
  }
}

function target(run: Run, { fire, aim, auto }: Input) {
  const hero = run.hero
  if (fire) return { x: hero.x + fire[0], y: hero.y + fire[1] }
  if (aim || !auto) return aim
  return run.foes
    .filter(enemy => enemy.born <= 0)
    .sort((a, b) => distance(hero, a) - distance(hero, b))[0]
}

export function shoot(run: Run, input: Input) {
  run.firing = input.fire
  const hero = run.hero
  const aim = target(run, input)
  if (!aim) {
    if (input.x) hero.facing = Math.sign(input.x)
    return
  }
  hero.facing = Math.sign(aim.x - hero.x) || hero.facing
  if (hero.shot > 0) return
  const direction = angle(hero, aim)
  fire(run, hero, direction, 236, run.damage)
  for (let i = 1; i <= run.level('fan'); i++) {
    fire(run, hero, direction + i * 0.2, 236, run.damage * 0.6)
    fire(run, hero, direction - i * 0.2, 236, run.damage * 0.6)
  }
  hero.shot = 0.245 / (1 + 0.35 * run.level('rapid'))
  run.sound('drop')
}

export function updatePlayer(run: Run, dt: number, input: Input) {
  const hero = run.hero
  hero.cooldown = Math.max(0, hero.cooldown - dt)
  hero.immune -= dt
  hero.shot -= dt
  hero.dash -= dt
  movePlayer(run, dt, input)
  shoot(run, input)
  run.cell.hearts = run.hearts.filter(heart => {
    if (distance(hero, heart) > 17 || hero.hp === hero.max) return true
    hero.hp++
    burst(run.particles, hero, 'heal', 4)
    run.sound('heal')
    return false
  })
}
