import test from 'node:test'
import assert from 'node:assert/strict'
import { notes, songSteps } from 'plonkjs'
import { relics } from '../dist/engine/floor.js'
import { Run } from '../dist/engine/game.js'
import { theme } from '../dist/client/music/score.js'
import { arrangement } from '../dist/client/music/mix.js'
import { Soundtrack } from '../dist/client/music/player.js'

test('Every buff unlocks a real plonk part, stacking without unbounded gain', () => {
  const run = new Run(6)
  const steps = songSteps(theme)
  const events = notes(theme, 0, steps)
  const instruments = new Set(events.map(note => note.instrument))
  assert.equal(steps, 8 * 16)
  assert.deepEqual(instruments, new Set(Object.keys(arrangement(run).layers)))
  for (const note of events) {
    const voice = theme.instruments[note.instrument]
    assert.ok(voice.wave === 'noise' || note.freq > 0, note.instrument)
  }
  for (const buff of [...relics, 'burn']) {
    assert.equal(arrangement(run).layers[buff], 0)
    run.grant(buff)
    const once = arrangement(run).layers[buff]
    assert.ok(once > 0)
    for (let i = 0; i < 26; i++) run.grant(buff)
    const stacked = arrangement(run).layers[buff]
    assert.ok(stacked > once && stacked <= 1)
  }
})

test('Health follows the current maximum; clearing rooms builds intensity only once', () => {
  const run = new Run(6)
  run.hurt()
  assert.ok(arrangement(run).layers.pulse > 0)
  run.grant('life')
  assert.equal(arrangement(run).layers.pulse, 0)
  const start = arrangement(run)
  run.foes = []
  run.step(1 / 60)
  assert.ok(arrangement(run).layers.steam > start.layers.steam)
  run.travel(1)
  run.foes = []
  run.step(1 / 60)
  const twoRooms = arrangement(run)
  assert.ok(run.travel(0))
  assert.deepEqual(arrangement(run), twoRooms)
  run.hero.hp = 0
  assert.equal(arrangement(run).layers.pulse, 1)
})

test('The menu, floors and boss have distinct arrangements; progress resets each floor', () => {
  const run = new Run(6)
  let previous = arrangement()
  for (let floor = 0; floor < 3; floor++) {
    const start = arrangement(run)
    assert.ok(start.tempo > previous.tempo)
    assert.equal(start.layers.march, 0)
    for (const room of run.map) room.cleared = true
    const clear = arrangement(run)
    assert.ok(clear.layers.kick > start.layers.kick)
    assert.ok(run.ascend())
    run.choose(0)
    assert.equal(arrangement(run).layers.steam, start.layers.steam)
    previous = start
  }
  assert.ok(arrangement(run).layers.march > 0)
  assert.ok(arrangement(run).tempo > previous.tempo)
})

test('Changes keep the beat, pause resumes the phrase and both endings reset it', () => {
  const starts = []
  const player = {
    playing: false,
    step: 33,
    play(song, { at }) {
      assert.equal(this.playing, false)
      starts.push(at)
      this.playing = true
    },
    stop() {
      this.playing = false
    },
    layer() {},
    tempo() {},
  }
  const music = new Soundtrack(player)
  const run = new Run(6)
  music.sync(run)
  run.grant('speed')
  run.hurt()
  music.sync(run)
  run.phase = 'paused'
  music.sync(run)
  assert.equal(player.playing, false)
  run.phase = 'play'
  music.sync(run)
  for (const ending of ['dead', 'won']) {
    run.phase = ending
    music.sync(run)
    assert.equal(player.playing, false)
    music.sync(new Run(2))
  }
  assert.deepEqual(starts, [0, 33, 0, 0])
})
