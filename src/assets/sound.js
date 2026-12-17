let ctx
let enabled = true
try {
  enabled = localStorage.getItem('tpot-audio') !== 'off'
} catch {
  /* private window */
}
export function unlock() {
  if (!enabled || !window.AudioContext) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
}
export const isOn = () => enabled
export function toggle() {
  enabled = !enabled
  try {
    localStorage.setItem('tpot-audio', enabled ? 'on' : 'off')
  } catch {
    /* in-memory only */
  }
  if (!enabled) ctx?.suspend()
  else {
    unlock()
    sound('heal')
  }
}
function note(freq, end, len, volume, type = 'triangle', delay = 0) {
  const o = ctx.createOscillator(),
    gain = ctx.createGain()
  const t = ctx.currentTime + delay
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + len)
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(gain).connect(ctx.destination)
  o.start(t)
  o.stop(t + len)
}
const jingles = {
  clear: [494, 740, 988],
  heal: [660, 988],
  start: [294, 440, 587],
  king: [147, 139, 110, 73],
  choice: [392, 494, 587, 784],
  won: [392, 494, 587, 784, 988, 1175, 1568],
  dead: [294, 262, 220, 147, 110],
}
export function sound(event) {
  if (!enabled || !ctx) return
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
