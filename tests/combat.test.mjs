import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/assets/engine/game.js'
import { tick } from '../src/assets/engine/input.js'
import { spawn, updateEnemy } from '../src/assets/engine/enemies.js'
import { shoot, updatePlayer } from '../src/assets/engine/player.js'
import { advanceShot } from '../src/assets/engine/projectiles.js'

function firstAttack(type, shotCount) {
  const cues = []
  const run = new Run(5, false, id => cues.push(id))
  spawn(run, [type])
  const enemy = run.foes.at(-1)
  enemy.born = enemy.wait = 0
  updateEnemy(run, enemy, tick)
  assert.equal(run.shots.length, shotCount)
  assert.equal(cues.at(-1), type)
  return { run, enemy }
}

test('Tea fires once and espresso follows up before its long cooldown', () => {
  firstAttack('tea', 1)
  const { run, enemy } = firstAttack('bean', 1)
  for (let i = 0; i < 13; i++) updateEnemy(run, enemy, tick)
  assert.equal(run.shots.length, 2)
  assert.ok(enemy.wait > 2)
})

test('Washer sprays a fan; scale rotates a balanced ring', () => {
  const washer = firstAttack('washer', 5)
  assert.equal(new Set(washer.run.shots.map(b => b.vx)).size, 5)
  const { run, enemy } = firstAttack('scale', 8)
  assert.ok(Math.abs(run.shots.reduce((sum, b) => sum + b.vx, 0)) < 1e-8)
  enemy.wait = 0
  updateEnemy(run, enemy, tick)
  assert.notEqual(run.shots[8].vx, run.shots[0].vx)
})

test('Berry warns before charging', () => {
  const { run, enemy } = firstAttack('berry', 0)
  assert.ok(enemy.warning > 0 && !enemy.charge)
  for (let i = 0; i < 36; i++) updateEnemy(run, enemy, tick)
  assert.ok(enemy.charge > 0)
})

test('Piercing tears hit each target once, freeze, stack power, spread and rapid fire', () => {
  const run = new Run(7)
  for (const perk of ['pierce', 'fan', 'fan', 'frost', 'rapid', 'power', 'power', 'burn'])
    run.grant(perk)
  shoot(run, { fire: [1, 0] })
  assert.equal(run.shots.length, 5)
  assert.ok(run.hero.shot < 0.2)
  const shot = run.shots[0]
  assert.equal(shot.damage, 6)
  const [a, b] = run.foes
  for (const [i, e] of [a, b].entries())
    Object.assign(e, { x: shot.x + 20 + i * 35, y: shot.y, born: 0, hp: 20 })
  for (let i = 0; i < 20 && advanceShot(run, shot, tick); i++) {
    /* move until second impact */
  }
  assert.equal(a.hp, 14)
  assert.equal(b.hp, 14)
  assert.ok(a.slow > 0 && b.slow > 0)
  run.grant('storm')
  run.grant('speed')
  run.grant('life')
  assert.equal(run.hero.hp, 6)
  updatePlayer(run, tick, { dash: true })
  assert.equal(run.shots.length, 19)
})

test('The boss summons twice; killing it cannot bypass surviving guards', () => {
  const run = new Run(8)
  run.picks = [2, 0, 1]
  run.nextFloor()
  const boss = run.boss
  boss.hp = 1
  for (let i = 0; i < 40; i++) run.step(tick)
  assert.equal(run.foes.length, 5)
  boss.hp = 0
  run.step(tick)
  assert.equal(run.phase, 'play')
  assert.equal(run.ascend(), false)
  run.foes.forEach(e => {
    e.hp = 0
  })
  run.step(tick)
  assert.equal(run.phase, 'won')
})
