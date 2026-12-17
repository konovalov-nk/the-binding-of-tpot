import test from 'node:test'
import assert from 'node:assert/strict'
import { FixedClock } from '@debuffjp/core'
import { Run } from '../dist/engine/game.js'
import { controls, cardinal, tick } from '../dist/engine/input.js'
import { clock } from '../dist/client/play.js'

test('WASD strafes while the last held arrow fires repeated cardinal tears; release stops', () => {
  const keys = new Set(['KeyA', 'ArrowUp', 'ArrowRight'])
  const run = new Run(6)
  const start = run.hero.x
  for (let i = 0; i < 17; i++) run.step(tick, controls(keys))
  assert.ok(run.hero.x < start)
  assert.equal(run.shots.length, 2)
  assert.ok(run.shots.every(b => b.vx > 0 && b.vy === 0))
  keys.delete('ArrowRight')
  for (let i = 0; i < 15; i++) run.step(tick, controls(keys))
  assert.ok(run.shots.at(-1).vy < 0)
  keys.delete('ArrowUp')
  run.shots = []
  for (let i = 0; i < 20; i++) run.step(tick, controls(keys))
  assert.ok(!run.shots.some(s => s.friendly))
  assert.deepEqual(controls(new Set(['ArrowDown'])), { x: 0, y: 0, fire: [0, 1] })
  assert.deepEqual(cardinal(-15, 8), [-1, 0])
  assert.deepEqual(cardinal(7, 22), [0, 1])
  assert.equal(cardinal(2, 2), undefined)
})

test('Opposite keys cancel and a four-pixel stick movement fires even on the boundary', () => {
  assert.equal(controls(new Set(['KeyW', 'KeyS'])).y, 0)
  assert.deepEqual(cardinal(4, 0), [1, 0])
  assert.deepEqual(cardinal(0, -4), [0, -1])
  assert.deepEqual(cardinal(3, -3), [0, -1])
})

test('Fixed steps preserve fractional frames, limit catch-up and ignore negative deltas', () => {
  // A zero step would prevent the clock from ever finishing a frame.
  assert.equal(clock.step, 1 / 60)
  const timer = new FixedClock(clock)
  const run = new Run(6)
  for (const dt of [tick / 2, -1, tick / 2, 1]) timer.advance(dt, step => run.step(step))
  assert.equal(timer.tick, 7)
  assert.ok(Math.abs(run.time - 7 * tick) < 1e-9)
})

test('Auto aim, manual targeting, dodge immunity, cooldown and pause', () => {
  const run = new Run(12)
  const p = run.hero
  for (let i = 0; i < 36; i++) run.step(1 / 60, { auto: true })
  assert.ok(
    run.shots.some(s => s.friendly),
    'auto-fire did not start',
  )
  const start = p.x
  run.step(1 / 60, { x: 1, dash: true })
  run.hurt()
  assert.equal(p.hp, p.max)
  const cooldown = p.cooldown
  for (let i = 0; i < 12; i++) run.step(1 / 60, { x: 1, dash: true })
  for (let i = 0; i < 18; i++) run.step(1 / 60, { aim: { x: p.x, y: 0 } })
  assert.ok(run.shots.some(s => s.friendly && Math.abs(s.vx) < 0.01 && s.vy < 0))
  assert.ok(p.x - start > 50)
  assert.ok(p.cooldown < cooldown && p.cooldown > 0)
  run.phase = 'paused'
  const before = JSON.stringify(run)
  for (let i = 0; i < 120; i++) run.step(1 / 60, { x: -1 })
  assert.equal(JSON.stringify(run), before)
})
