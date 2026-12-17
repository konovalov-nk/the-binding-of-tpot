import type { Enemy } from '../engine/enemies.js'
import type { Run } from '../engine/game.js'

type Sprite = (
  id: number,
  x: number,
  y: number,
  scale?: number,
  alpha?: number,
  tint?: string,
  flipX?: boolean,
) => void

// Frame indices in actors.png. Each walking animation uses two adjacent frames.
const walk = { sugar: 2, tea: 4, king: 16, bean: 18, scale: 20, washer: 22 }
const effects = { dash: 9, hurt: 10, impact: 11, heal: 12, spark: 15 }

function warning(draw: Sprite, run: Run, enemy: Enemy) {
  if (enemy.warning <= 0) return
  for (let offset = 12; offset < 104; offset += 5) {
    const x = enemy.x + Math.cos(enemy.move) * offset
    const y = enemy.y + Math.sin(enemy.move) * offset
    if (x < 18 || x > run.w - 18 || y < 31 || y > run.h - 18) break
    draw(10, x, y, 0.34, 0.8)
  }
}

function drawMonster(draw: Sprite, run: Run, enemy: Enemy) {
  const { x, y, type } = enemy
  const size = type === 'king' ? 1.4 : 1
  draw(13, x, y + enemy.r, size * 0.85)
  if (enemy.born > 0) draw(15, x, y, size + enemy.born * 2)
  warning(draw, run, enemy)
  drawMonsterFrame(draw, enemy, run.time, size)
  if (enemy.flash > 0.02) draw(11, x - 5, y - 3, 1.35)
  if (enemy.wait < 0.3 && !['berry', 'sugar'].includes(type)) draw(10, x, y, 1 - enemy.wait)
}

function drawMonsterFrame(draw: Sprite, enemy: Enemy, time: number, size: number) {
  const { x, y, type } = enemy
  const step = Math.floor(time * 6) % 2
  const frame = type === 'berry' ? 6 + Number(enemy.warning > 0) : walk[type] + step
  const bob = Math.sin(time * 8 + x / 27) * (type === 'tea' ? 3 : 1)
  const opacity = enemy.flash > 0 ? 0.5 : 1 - enemy.born
  draw(frame, x, y + bob - 2, size, opacity, enemy.slow > 0 ? '#77eaff' : '#fff')
}

function drawHero(draw: Sprite, { hero, time, firing }: Run) {
  draw(13, hero.x, hero.y + 10)
  const step = Math.floor(time * 12) % 2
  const walking = hero.moving ? step : 0
  const faded = hero.immune > 0 && step
  draw(walking, hero.x, hero.y - 1 - walking, 1, faded ? 0.45 : 1, '#fff', hero.facing > 0)
  if (firing) draw(9, hero.x + 17 * firing[0], hero.y + 17 * firing[1], 0.6, 0.8)
}

function projectiles(draw: Sprite, run: Run) {
  const color = run.perks.has('burn') ? '#ffbb60' : '#fff'
  const colors = { 9: color, 10: '#fff' }
  for (const shot of run.shots) {
    const frame = shot.friendly ? 9 : 10
    draw(frame, shot.x - shot.vx * 0.035, shot.y - shot.vy * 0.035, 0.68, 0.47)
    draw(frame, shot.x, shot.y, 1, 1, colors[frame])
  }
}

function drawProps(draw: Sprite, run: Run) {
  for (const crate of run.boxes) {
    draw(13, crate.x, crate.y + 10)
    draw(8, crate.x, crate.y, 1, crate.flash > 0 ? 0.55 : 1)
  }
  for (const heart of run.hearts) draw(12, heart.x, heart.y + Math.sin(run.time * 5) * 2, 0.8)
}

export function drawActors(draw: Sprite, run: Run) {
  drawProps(draw, run)
  for (const enemy of run.foes) drawMonster(draw, run, enemy)
  drawHero(draw, run)
  projectiles(draw, run)
  for (const particle of run.particles) {
    draw(effects[particle.kind], particle.x, particle.y, Math.min(0.9, particle.life * 3.3), 0.87)
  }
}
