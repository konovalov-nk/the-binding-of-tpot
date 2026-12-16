import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/assets/game.js'
import { tick } from '../src/assets/engine/input.js'

test('Attack timings, fan, rotating ring and dash warning have distinct cues', () => {
  const cues = []
  const run = new Run(5, false, id=>cues.push(id))
  for (const [type,n] of Object.entries({tea:1,bean:1,washer:5,scale:8,berry:0})) {
    run.shots = []
    run.spawn([type])
    const enemy = run.foes.at(-1)
    enemy.born = enemy.wait = 0
    run.enemy(enemy,tick)
    assert.equal(run.shots.length,n)
    assert.equal(cues.at(-1),type)
    if (type==='bean') {
      for (let i=0;i<13;i++) run.enemy(enemy,tick)
      assert.equal(run.shots.length,2)
      assert.ok(enemy.wait>2)
    }
    if (type==='washer') assert.equal(new Set(run.shots.map(b=>b.vx)).size,5)
    if (type==='scale') {
      assert.ok(Math.abs(run.shots.reduce((sum,b)=>sum+b.vx,0)) < 1e-8)
      enemy.wait = 0
      run.enemy(enemy,tick)
      assert.notEqual(run.shots[8].vx,run.shots[0].vx)
    }
    if (type==='berry') {
      assert.ok(enemy.warning>0 && !enemy.charge)
      for (let i=0;i<36;i++) run.enemy(enemy,tick)
      assert.ok(enemy.charge>0)
    }
  }
})

test('Piercing tears hit each target once, freeze, stack power, spread and rapid fire', () => {
  const run = new Run(7)
  for (const perk of ['pierce','fan','fan','frost','rapid','power','power','burn']) run.grant(perk)
  run.shoot({fire:[1,0]})
  assert.equal(run.shots.length,5)
  assert.ok(run.hero.shot<.2)
  const shot = run.shots[0]
  assert.equal(shot.damage,6)
  const [a,b] = run.foes
  for (const [i,e] of [a,b].entries()) Object.assign(e,{x:shot.x+20+i*35,y:shot.y,born:0,hp:20})
  for (let i=0;i<20 && run.fly(shot,tick);i++) { /* move until second impact */ }
  assert.equal(a.hp,14)
  assert.equal(b.hp,14)
  assert.ok(a.slow>0 && b.slow>0)
  run.grant('storm')
  run.grant('speed')
  run.grant('life')
  assert.equal(run.hero.hp,6)
  run.player(tick,{dash:true})
  assert.equal(run.shots.length,19)
})

test('The boss summons twice; killing it cannot bypass surviving guards', () => {
  const run = new Run(8)
  run.picks = [2,0,1]
  run.nextFloor()
  const boss = run.boss
  boss.hp = 1
  for (let i=0;i<40;i++) run.step(tick)
  assert.equal(run.foes.length,5)
  boss.hp = 0
  run.step(tick)
  assert.equal(run.phase,'play')
  assert.equal(run.ascend(),false)
  run.foes.forEach(e=>{e.hp=0})
  run.step(tick)
  assert.equal(run.phase,'won')
})
