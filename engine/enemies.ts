import { angle, circle, distance, move, type Body } from './arena.js'
import { stats, type Monster } from './floor.js'
import type { Run } from './game.js'
import { fire, radial } from './projectiles.js'

export interface Enemy extends Body {
  type: Monster
  hp: number
  max: number
  speed: number
  flash: number
  slow: number
  warning: number
  charge: number
  wait: number
  born: number
  move: number
  pattern: number
  stage: number
}

function placeEnemy(run: Run, enemy: Enemy) {
  if (enemy.type === 'king') {
    enemy.x = run.w / 2
    enemy.y = 63
    run.boss = enemy
    return
  }
  const obstacles = [...run.foes, ...run.boxes]
  for (let attempt = 0; attempt < 50; attempt++) {
    const direction = enemy.move + attempt * 2.4
    enemy.x = run.w / 2 + Math.cos(direction) * (run.w / 2 - 35)
    enemy.y = run.h / 2 + 8 + Math.sin(direction) * (run.h / 2 - 47)
    if (distance(enemy, run.hero) > 68 && obstacles.every(body => distance(enemy, body) > 26))
      return
  }
}

export function spawn(run: Run, types: Monster[]) {
  const start = run.random() * circle
  types.forEach((type, i) => {
    const hp = stats[type].hp + (type === 'king' ? 0 : run.floorIndex * 3)
    const enemy: Enemy = {
      ...stats[type],
      hp,
      max: hp,
      type,
      x: 0,
      y: 0,
      flash: 0,
      slow: 0,
      warning: 0,
      charge: 0,
      wait: 0.75 + run.random() * 0.85,
      born: 0.55,
      move: start + (i * circle) / types.length,
      pattern: 0,
      stage: 0,
    }
    placeEnemy(run, enemy)
    run.foes.push(enemy)
  })
}

function summonGuards(run: Run, king: Enemy) {
  if (king.stage < 2 && king.hp <= (stats.king.hp * (2 - king.stage)) / 3) {
    spawn(run, king.stage === 0 ? ['bean', 'sugar'] : ['washer', 'berry'])
    king.stage++
  }
}

function fan(run: Run, enemy: Enemy, aim: number, spread: number, speed: number) {
  for (let i = -2; i <= 2; i++) fire(run, enemy, aim + i * spread, speed)
}

function kingAttack(run: Run, king: Enemy, aim: number) {
  summonGuards(run, king)
  if (king.wait > 0) return
  king.pattern++
  if (king.pattern % 3 === 0) {
    fan(run, king, aim, 0.24, 97)
  } else {
    radial(run, king, 10 + king.stage, 57 + 6 * king.stage, aim + king.pattern * 0.13)
  }
  run.sound('volley')
  king.wait = 1.66 - king.stage * 0.18
}

function attack(run: Run, enemy: Enemy, aim: number) {
  if (enemy.wait > 0) return
  switch (enemy.type) {
    case 'tea':
      fire(run, enemy, aim, 93)
      enemy.wait = 1.65
      break
    case 'bean':
      // Espresso double shot, retarget between shots.
      fire(run, enemy, aim, 128)
      enemy.wait = enemy.pattern++ % 2 ? 2.25 : 0.21
      break
    case 'washer':
      fan(run, enemy, aim, 0.31, 82)
      enemy.wait = 2.35
      break
    case 'scale':
      radial(run, enemy, 8, 63, (enemy.pattern++ * Math.PI) / 8)
      enemy.wait = 2.65
      break
    default:
      return
  }
  run.sound(enemy.type)
}

function charge(run: Run, enemy: Enemy, dt: number, aim: number) {
  if (enemy.charge > 0) {
    enemy.charge -= dt
    return { direction: enemy.move, speed: 190 }
  }
  if (enemy.warning > 0) {
    enemy.warning -= dt
    if (enemy.warning <= 0) enemy.charge = 0.54
    return { direction: aim, speed: 0 }
  }
  if (enemy.wait <= 0) {
    enemy.move = aim
    enemy.warning = 0.58
    enemy.wait = 2.65
    run.sound('berry')
  }
  return { direction: aim, speed: enemy.speed }
}

function steer(run: Run, enemy: Enemy, dt: number) {
  const aim = angle(enemy, run.hero)
  if (enemy.type === 'berry') return charge(run, enemy, dt, aim)
  if (enemy.type === 'king') kingAttack(run, enemy, aim)
  else attack(run, enemy, aim)
  return { direction: aim + strafeOffset(run, enemy), speed: enemy.speed }
}

function strafeOffset(run: Run, enemy: Enemy) {
  if (enemy.type === 'tea' && distance(enemy, run.hero) < 110) return Math.PI * 0.62
  if (enemy.type === 'bean') return Math.sin(run.time * 3) * 1.2
  return 0
}

function separateEnemies(run: Run, enemy: Enemy, dt: number) {
  for (const other of run.foes) {
    if (other === enemy || distance(other, enemy) >= other.r + enemy.r + 1) continue
    const away = angle(other, enemy)
    move(run, enemy, Math.cos(away) * dt * 25, Math.sin(away) * dt * 25)
  }
}

export function updateEnemy(run: Run, enemy: Enemy, dt: number) {
  enemy.flash -= dt
  enemy.born -= dt
  if (enemy.born > 0) return
  enemy.slow -= dt
  enemy.wait -= dt
  const { direction, speed } = steer(run, enemy, dt)
  const velocity = enemy.slow > 0 ? speed * 0.42 : speed
  separateEnemies(run, enemy, dt)
  move(run, enemy, Math.cos(direction) * velocity * dt, Math.sin(direction) * velocity * dt)
  if (distance(enemy, run.hero) < enemy.r + run.hero.r) run.hurt()
}
