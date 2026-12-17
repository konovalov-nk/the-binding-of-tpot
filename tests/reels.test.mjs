import test from 'node:test'
import assert from 'node:assert/strict'
import { notes, songSteps, stepSeconds } from 'plonkjs'
import { Run } from '../dist/engine/game.js'
import { Director } from '../dist/client/music/director.js'
import { Soundtrack } from '../dist/client/music/player.js'
import { homes, names } from '../dist/client/music/reels.js'
import { theme } from '../dist/client/music/score.js'

function history(seed, framesPerStep) {
  const director = new Director(seed, 0)
  const changes = []
  for (let frame = 0; frame < 16 * 160 * framesPerStep; frame++) {
    const step = frame / framesPerStep
    const last = director.current
    director.follow(step, 0)
    if (director.current !== last)
      changes.push({ bar: Math.ceil(step / 16), reel: director.current })
  }
  return changes
}

test('A stationary player hears changing phrases after 4, 8 or 12 bars, independent of FPS', () => {
  const durations = new Set()
  const variations = new Set()
  for (let seed = 0; seed < 32; seed++) {
    const changes = history(seed, 1)
    assert.deepEqual(changes, history(seed, 9))
    const firstEpisodes = changes.slice(0, 3).map(change => change.reel)
    assert.deepEqual(new Set(firstEpisodes), new Set(['oldTown', 'rain', 'lanterns']))
    let start = 0
    for (const change of changes) {
      durations.add(change.bar - start)
      variations.add(change.reel)
      start = change.bar
    }
    assert.ok(160 - start < 12)
  }
  assert.deepEqual(durations, new Set([4, 8, 12]))
  assert.deepEqual(variations, new Set(['oldTown', 'rain', 'lanterns']))
  assert.notDeepEqual(history(6, 1), history(41, 1))
})

test('About 30% of both home themes and episodes change at the first opportunity', () => {
  const first = []
  const second = []
  for (let seed = 0; seed < 512; seed++) {
    const [episode, home] = history(seed, 1)
    if (episode.bar === 4) first.push(episode.reel)
    if (home.bar - episode.bar === 4) second.push(home.reel)
  }
  const nearThirtyPercent = sample => Math.abs(sample.length / 512 - 0.3) < 0.06
  assert.ok(nearThirtyPercent(first))
  assert.ok(nearThirtyPercent(second))
  assert.deepEqual(new Set(first), new Set(['rain', 'lanterns']))
})

test('A request can use the first pickup, but a late request waits for the next bar', () => {
  const director = new Director(41, 0)
  director.follow(12, 1)
  assert.equal(director.current, homes[1])
  director.follow(30, 2)
  assert.equal(director.current, homes[1])
  director.follow(44, 2)
  assert.equal(director.current, homes[2])
})

test('Every reel has a distinct motif and bass line, with space for the common pickup', () => {
  const steps = songSteps(theme)
  const events = notes(theme, 0, steps)
  const seconds = stepSeconds(theme.bpm)
  for (const part of ['lead', 'bass']) {
    const lines = names.map(name => events.filter(n => n.instrument === `${name}.${part}`))
    const pitches = lines.map(line => line.map(n => n.freq).join(','))
    assert.equal(new Set(pitches).size, names.length)
    for (const note of lines.flat()) assert.ok((note.time / seconds) % 16 < 12)
  }
  for (let beat = 12; beat < steps; beat += 16) {
    const pickup = notes(theme, beat, beat + 4).filter(n => n.instrument === 'link')
    assert.equal(pickup.length, 2)
    assert.ok(pickup.every(n => n.duration === 4 * seconds))
  }
})

function sequencer() {
  return {
    step: 0,
    playing: false,
    starts: [],
    levels: new Map(),
    changes: [],
    speeds: [],
    layer(id, gain, fade) {
      this.changes.push({ id, gain, fade })
      this.levels.set(id, gain)
    },
    play(song, { at }) {
      this.starts.push(at)
      this.step = at
      this.playing = true
    },
    stop() {
      this.playing = false
    },
    tempo(scale) {
      this.speeds.push(scale)
    },
  }
}

test('Floor requests win over a due variation and crossfade on the pickup without restarting', () => {
  const run = new Run(6)
  run.grant('fan')
  const player = sequencer()
  const music = new Soundtrack(player)
  music.sync(run)
  for (let floor = 1; floor <= 3; floor++) {
    run.picks.push(0)
    run.nextFloor()
    player.step = 64 * floor - 8
    music.sync(run)
    assert.ok(player.levels.get(`${homes[floor - 1]}.lead`) > 0)
    player.changes.length = 0
    player.step += 4
    music.sync(run)
    assert.equal(player.levels.get(`${homes[floor - 1]}.lead`), 0)
    assert.ok(player.levels.get(`${homes[floor]}.lead`) > 0)
    assert.equal(player.changes.length, 6)
    assert.ok(player.changes.every(c => c.fade > 0.1 && c.fade < 0.5))
    assert.ok(player.levels.get('fan') > 0)
  }
  assert.deepEqual(player.starts, [0])
  for (let i = 1; i < player.speeds.length; i++) {
    assert.ok(Math.abs(player.speeds[i] - player.speeds[i - 1]) <= 0.02001)
  }
})

test('Room travel and pause preserve musical age and music never advances combat RNG', () => {
  const run = new Run(41)
  const player = sequencer()
  const music = new Soundtrack(player)
  music.sync(run)
  run.cell.cleared = true
  assert.ok(run.travel(1))
  const reference = new Run(41)
  reference.cell.cleared = true
  reference.travel(1)
  player.step = 44
  music.sync(run)
  run.phase = 'paused'
  music.sync(run)
  player.step = 3000
  run.phase = 'play'
  music.sync(run)
  assert.deepEqual(player.starts, [0, 44])
  const expected = history(run.seed, 1)[0]
  for (let step = 45; step <= expected.bar * 16; step++) {
    player.step = step
    music.sync(run)
  }
  assert.ok(player.levels.get(`${expected.reel}.lead`) > 0)
  assert.equal(reference.random(), run.random())
})
