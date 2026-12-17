import { Player } from 'plonkjs'
import type { Run } from '../engine/game.js'
import { Soundtrack } from './music/player.js'

let ctx: AudioContext | undefined
let musicBus: GainNode | undefined
let soundtrack: Soundtrack | undefined
let musicTimer: number | undefined
const levels = { music: 45, effects: 100 }
export type Channel = keyof typeof levels
let enabled = true
try {
  enabled = localStorage.getItem('tpot-audio') !== 'off'
  for (const channel of ['music', 'effects'] as const) {
    const saved = Number(localStorage.getItem(`tpot-${channel}`) ?? levels[channel])
    if (saved >= 0 && saved <= 100) levels[channel] = saved
  }
} catch {
  /* private window */
}
export function unlock() {
  if (!enabled || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
}
export const isOn = () => enabled
export const volume = (channel: Channel) => levels[channel]

export function setVolume(channel: Channel, percent: number) {
  levels[channel] = percent
  if (channel === 'music' && musicBus) musicBus.gain.value = musicGain()
  try {
    localStorage.setItem(`tpot-${channel}`, String(percent))
  } catch {
    /* in-memory only */
  }
}

// Keep attack warnings audible even with every instrument unlocked.
const musicGain = () => 0.26 * (levels.music / 100)
export function syncMusic(run?: Run) {
  window.clearTimeout(musicTimer)
  if (!ctx || !enabled || !levels.music || document.hidden) return soundtrack?.pause()
  if (!soundtrack) {
    musicBus = ctx.createGain()
    musicBus.gain.value = musicGain()
    musicBus.connect(ctx.destination)
    soundtrack = new Soundtrack(new Player({ context: ctx, destination: musicBus }))
  }
  soundtrack.sync(run)
  // The game loop stops on the filter screen. Keep following the audio clock
  // there too; plonk itself schedules the notes with sample-level timing.
  if (!run || run.phase === 'play' || run.phase === 'choice') {
    musicTimer = window.setTimeout(() => syncMusic(run), 60)
  }
}
export const resetMusic = () => soundtrack?.reset()

export function toggle() {
  enabled = !enabled
  try {
    localStorage.setItem('tpot-audio', enabled ? 'on' : 'off')
  } catch {
    /* in-memory only */
  }
  if (!enabled) {
    soundtrack?.pause()
    ctx?.suspend()
  } else {
    unlock()
    sound('heal')
  }
}
function note(
  freq: number,
  end: number,
  len: number,
  volume: number,
  type: OscillatorType = 'triangle',
  delay = 0,
) {
  if (!ctx) return
  const o = ctx.createOscillator(),
    gain = ctx.createGain()
  const t = ctx.currentTime + delay
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + len)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime((volume * levels.effects) / 100, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(gain).connect(ctx.destination)
  o.start(t)
  o.stop(t + len)
}
const jingles: Record<string, number[]> = {
  clear: [494, 740, 988],
  heal: [660, 988],
  start: [294, 440, 587],
  king: [147, 139, 110, 73],
  choice: [392, 494, 587, 784],
  won: [392, 494, 587, 784, 988, 1175, 1568],
  dead: [294, 262, 220, 147, 110],
}
export function sound(event: string) {
  if (!enabled || !ctx || !levels.effects) return
  if (jingles[event]) {
    jingles[event].forEach((f, i) => note(f, f, 0.35, 0.085, 'triangle', i * 0.091))
    return
  }
  switch (event) {
    case 'door':
      note(98, 56, 0.17, 0.08)
      note(330, 247, 0.12, 0.035, 'triangle', 0.07)
      break
    case 'click':
      note(460, 750, 0.11, 0.065)
      break
    case 'drop':
      note(510, 940, 0.062, 0.03, 'sine')
      break
    case 'pop':
      note(300, 58, 0.12, 0.105)
      break
    case 'tea':
      note(200, 125, 0.13, 0.04)
      break
    case 'berry':
      note(160, 670, 0.42, 0.033, 'sawtooth')
      break
    case 'bean':
      note(840, 135, 0.09, 0.04, 'square')
      break
    case 'washer':
      for (let i = 0; i < 4; i++) note(280 + i * 57, 740, 0.13, 0.046, 'sine', i * 0.06)
      break
    case 'scale':
      note(110, 53, 0.42, 0.05, 'square')
      note(147, 70, 0.38, 0.04)
      break
    case 'volley':
      note(196, 44, 0.4, 0.11)
      break
    case 'dash':
      note(135, 920, 0.2, 0.08)
      break
    case 'hurt':
      note(157, 36, 0.29, 0.06, 'sawtooth')
      break
  }
}
