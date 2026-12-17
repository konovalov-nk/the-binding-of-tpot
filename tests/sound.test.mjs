import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sound, unlock, toggle } from '../dist/client/sound.js'

test('Audio unlock, distinct attack envelopes, mute, resume and finite oscillator lifetime', () => {
  const events = []
  let suspended = false
  const param = {
    setValueAtTime(v, t) {
      events.push(['start', v, t])
    },
    linearRampToValueAtTime(v, t) {
      events.push(['peak', v, t])
    },
    exponentialRampToValueAtTime(v, t) {
      events.push(['end', v, t])
    },
  }
  globalThis.window = globalThis
  globalThis.AudioContext = class {
    currentTime = 3
    get state() {
      return suspended ? 'suspended' : 'running'
    }
    suspend() {
      suspended = true
    }
    resume() {
      suspended = false
    }
    createGain() {
      return { gain: param, connect() {} }
    }
    createOscillator() {
      return {
        frequency: param,
        connect: node => node,
        start: t => events.push(['on', t]),
        stop: t => events.push(['off', t]),
      }
    }
  }
  sound('tea')
  assert.equal(events.length, 0)
  unlock()
  const patterns = new Set()
  for (const cue of ['tea', 'bean', 'washer', 'scale', 'berry', 'volley']) {
    sound(cue)
    const stops = events.filter(e => e[0] === 'off')
    assert.ok(stops.length && stops.every(([, t]) => t > 3 && t < 4))
    assert.equal(stops.length, events.filter(e => e[0] === 'on').length)
    patterns.add(JSON.stringify(events.splice(0)))
  }
  assert.equal(patterns.size, 6)
  toggle()
  sound('won')
  assert.equal(events.length, 0)
  assert.ok(suspended)
  toggle()
  assert.ok(!suspended && events.length)
})
