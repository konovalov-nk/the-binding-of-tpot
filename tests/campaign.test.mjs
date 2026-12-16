import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/assets/game.js'
import { generate } from '../src/assets/engine/floor.js'

test('Different runs rearrange obstacles, enemies and perks', () => {
  const a = new Run(6), b = new Run(41)
  assert.notDeepEqual(a.boxes, b.boxes)
  assert.notDeepEqual(a.foes, b.foes)
  assert.notDeepEqual(a.map.map(c=>c.rewards),b.map.map(c=>c.rewards))
  assert.deepEqual(new Run(6).boxes, a.boxes)
})

test('Standing still loses; a fresh run resets combat and shopping state', () => {
  const run = new Run(6)
  for (let i = 0; i < 6000 && run.phase !== 'dead'; i++) {
    if (run.phase === 'choice') run.choose(2)
    run.step(1/60)
  }
  assert.equal(run.phase, 'dead')
  assert.equal(run.hero.hp, 0)
  assert.equal(run.room,0)
  const fresh = new Run(10)
  assert.equal(fresh.room, 0)
  assert.equal(fresh.kills, 0)
  assert.equal(fresh.perks.size, 0)
  assert.equal(fresh.hero.hp, fresh.hero.max)
  assert.equal(fresh.product, null)
})

test('100 seeds × 4 floors: connected, symmetric doors, distinct loot and reproducible encounters', () => {
  const layouts = new Set(), enemies = new Set()
  for (let seed=0;seed<100;seed++) for (let floor=0;floor<4;floor++) {
    const map = generate(seed, floor)
    assert.deepEqual(generate(seed,floor),map)
    assert.equal(map.length,[3,4,5,1][floor])
    layouts.add(JSON.stringify(map.map(c=>c.exits)))
    const seen = new Set([0])
    for (const id of seen) {
      const room = map[id]
      assert.equal(new Set(room.rewards).size, floor===3 ? 0 : 2)
      room.monsters.forEach(m=>enemies.add(m))
      room.exits.forEach((neighbor,i)=>{
        if (neighbor<0) return
        assert.equal(map[neighbor].exits[(i+2)%4],id)
        seen.add(neighbor)
      })
    }
    assert.equal(seen.size,map.length)
  }
  assert.ok(layouts.size>40)
  assert.equal(enemies.size,7)
})

test('No travel, stairs or loot during combat; walk through a door, return and take once', () => {
  const run = new Run(6)
  const origin = run.cell
  assert.equal(run.travel(1),false)
  assert.equal(run.ascend(),false)
  run.take(0)
  assert.equal(run.perks.size,0)
  for (let i=0;i<60;i++) run.step(1/60,{y:-1,dash:i===0})
  assert.equal(run.cell,origin)
  run.foes = []
  run.step(1/60)
  assert.equal(run.ascend(),false)
  for (let i=0;i<40 && run.cell===origin;i++) run.step(1/60,{y:-1})
  assert.equal(run.cell.id,1)
  assert.equal(run.travel(0),false)
  run.foes = []
  run.step(1/60)
  assert.equal(run.travel(0),true)
  assert.equal(run.foes.length,0)
  assert.equal(run.loot.length,2)
  const first = run.loot[0].id
  for (let i=0;i<20;i++) run.step(1/60,{x:-1})
  run.take(1)
  assert.deepEqual([...run.perks],[[first,1]])
  assert.equal(run.loot.length,0)
})
