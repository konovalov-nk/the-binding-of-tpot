import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/assets/engine/game.js'
import { offers } from '../src/assets/engine/offers.js'

// Movement only. Stay near the centre, repelled by nearby hazards.
function evade(run) {
  const p = run.hero
  let x = (run.w / 2 - p.x) / 55,
    y = (run.h / 2 + 8 - p.y) / 55
  for (const e of [...run.foes, ...run.shots]) {
    const distance = Math.hypot(p.x - e.x, p.y - e.y)
    if (e.friendly || distance > 75 || !distance) continue
    x += (3200 * (p.x - e.x)) / distance ** 3
    y += (3200 * (p.y - e.y)) / distance ** 3
  }
  return { x, y, auto: true }
}

function explore(run) {
  const priorities = ['rapid', 'power', 'fan', 'life', 'burn', 'pierce', 'storm', 'frost', 'speed']
  if (run.hero.hp <= 2) priorities.unshift('life')
  const pick = priorities.find(id => run.cell.rewards.includes(id))
  if (pick) run.take(run.cell.rewards.indexOf(pick))
  if (run.ascend()) return
  const frontier = c => c.exits.some(id => id >= 0 && !run.map[id].cleared)
  const next =
    run.map.find(c => run.canTravel(c.id) && !c.cleared) ??
    run.map.find(c => run.canTravel(c.id) && frontier(c))
  assert.ok(run.travel(next.id))
}

function chooseBonus(run, route) {
  assert.equal(run.foes.length, 0)
  assert.ok(run.complete)
  assert.equal(run.choices.length, run.floorIndex === 0 ? 3 : 2)
  const index = route[run.floorIndex]
  const id = run.choices[index].id
  const count = run.level(id)
  run.choose(index)
  assert.equal(run.level(id), count + 1)
}

function advanceRoute(run, route) {
  if (run.cell.cleared) explore(run)
  if (run.phase === 'choice') chooseBonus(run, route)
  run.step(1 / 60, evade(run))
}

function playRoute(route, seed) {
  const run = new Run(seed, route[2] === 1)
  for (let i = 0; i < 24000 && run.phase === 'play'; i++) {
    advanceRoute(run, route)
  }
  assert.equal(run.phase, 'won', `route ${route}`)
  assert.equal(
    [...run.perks.values()].reduce((a, b) => a + b),
    27,
  )
  assert.ok(run.boss.hp <= 0)
  assert.ok(run.kills >= 113)
  return run.product
}

function checkOffer(item, [tier, mode]) {
  assert.equal(item.adjustable, Boolean(mode))
  if (tier === 0) assert.ok(item.price <= 150)
  if (tier === 1) assert.ok(item.price > 150 && item.price <= 320)
  if (tier === 2) assert.equal(item.store, 'Coffeedesk')
  assert.ok(item.litres >= 1.5)
}

test('All 12 shopping paths can win by exploring, evading and taking upgrades', () => {
  const seen = new Set()
  const routes = [0, 1, 2].flatMap(tier =>
    [0, 1].flatMap(mode => [0, 1].map(choice => [tier, mode, choice])),
  )
  for (const route of routes) {
    const item = playRoute(route, 34 + seen.size)
    checkOffer(item, route)
    seen.add(item.url)
  }
  assert.equal(seen.size, offers.length)
})
