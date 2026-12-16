import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/assets/game.js'
import { directions, generate } from '../src/assets/engine/floor.js'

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
    assert.equal(map.length,[6,8,10,1][floor])
    if (floor !== 3) {
      const degrees = map.map(c=>c.exits.filter(id=>id>=0).length)
      assert.ok(degrees.some(n=>n===1), 'dead end')
      assert.ok(degrees.some(n=>n>=3), 'branch')
      assert.ok(degrees.reduce((a,b)=>a+b) >= 2*map.length, 'circuit')
    }
    layouts.add(JSON.stringify(map.map(c=>c.exits)))
    const seen = new Set([0])
    for (const id of seen) {
      const room = map[id]
      assert.equal(new Set(room.rewards).size, floor===3 ? 0 : 2)
      room.monsters.forEach(m=>enemies.add(m))
      room.exits.forEach((neighbor,i)=>{
        if (neighbor<0) return
        assert.equal(map[neighbor].exits[(i+2)%4],id)
        const [dx,dy] = directions[i]
        assert.equal(map[neighbor].x,room.x+dx)
        assert.equal(map[neighbor].y,room.y+dy)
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
  assert.equal(run.cell.id,origin.exits[0])
  assert.equal(run.travel(0),false)
  run.foes = []
  run.step(1/60)
  assert.equal(run.travel(0),true)
  assert.equal(run.foes.length,0)
  assert.equal(run.loot.length,2)
  const first = run.loot[0].id
  for (let i=0;i<56;i++) run.step(1/60,{y:1})
  for (let i=0;i<20;i++) run.step(1/60,{x:-1})
  run.take(1)
  assert.deepEqual([...run.perks],[[first,1]])
  assert.equal(run.loot.length,0)
})

test('Walking in any direction enters at the opposite wall on desktop and phone; return preserves loot and crates', () => {
  for (const portrait of [false,true]) {
    const checked = new Set()
    for (let seed=0;seed<20;seed++) for (const [side,[x,y]] of directions.entries()) {
      const run = new Run(seed,portrait)
      const origin = run.cell
      const id = origin.exits[side]
      if (id<0) continue
      checked.add(side)
      run.foes = []
      run.step(1/60)
      run.boxes.pop()
      run.hearts.push({x:60,y:70})
      for (let i=0;i<160 && run.cell===origin;i++) run.step(1/60,{x,y})
      assert.equal(run.cell.id,id)
      const {hero:p,w,h} = run
      if (x) {
        assert.ok(x>0 ? p.x<55 : p.x>w-55)
        assert.ok(Math.abs(p.y-h/2-8)<2)
      } else {
        assert.ok(y>0 ? p.y<70 : p.y>h-55)
        assert.equal(p.x,w/2)
      }
      assert.ok(run.foes.every(e=>Math.hypot(e.x-p.x,e.y-p.y)>68))
      assert.equal(run.travel(0),false)
      run.foes = []
      for (let i=0;i<60 && run.cell!==origin;i++) run.step(1/60,{x:-x,y:-y})
      assert.equal(run.cell,origin)
      assert.equal(run.boxes.length,3)
      assert.equal(run.loot.length,2)
      assert.deepEqual(run.hearts,[{x:60,y:70}])
      assert.equal(run.foes.length,0)
      assert.ok((p.x-w/2)*x+(p.y-h/2)*y>45)
      for(let i=0;i<20;i++) run.step(1/60)
      assert.equal(run.cell,origin)
    }
    assert.equal(checked.size,4)
  }
})

test('A map shortcut arrives through the last cleared neighbour, never through an unexplored room', () => {
  const run = new Run(6)
  for (const id of [1,2]) {
    run.foes = []
    run.step(1/60)
    assert.equal(run.canTravel(4),false)
    assert.ok(run.travel(id))
  }
  run.foes = []
  run.step(1/60)
  assert.equal(run.travel(5),false)
  assert.ok(run.travel(0))
  assert.ok(run.hero.x<55, 'arrives from room 1 to the west, not unexplored room 3 to the north')
  assert.equal(run.loot.length,2)
})
