import { controls, cardinal } from './engine/input.js'
const $ = id => document.getElementById(id)

const keys = new Set()
let stick,
  fireStick,
  aim,
  dash = false

export function readInput() {
  const keyboard = controls(keys)
  const { x, y } = stick || keyboard
  const fire = fireStick ? cardinal(fireStick.x, fireStick.y) : keyboard.fire

  const input = { x, y, aim, fire, dash }
  dash = false
  return input
}
export function holdKey(e) {
  if (e.code.startsWith('Arrow')) e.preventDefault()
  if (e.code === 'Space') {
    e.preventDefault()
    dash = true
  }
  keys.add(e.code)
}

document.addEventListener('keyup', e => keys.delete(e.code))

export function resetInput() {
  keys.clear()
  aim = stick = fireStick = null
  dash = false
  $('pad').firstChild.style.transform = ''
  $('aimPad').firstChild.style.transform = ''
}
const mouseAim = e => e.pointerType === 'mouse' && e.currentTarget === $('board')

function updateStick(e) {
  const shooting = e.currentTarget === $('aimPad')
  const active = shooting ? fireStick : stick
  if (active?.id !== e.pointerId) return
  const dx = e.clientX - active.ox,
    dy = e.clientY - active.oy
  const mag = Math.hypot(dx, dy)
  const scale = Math.min(1, ($('pad').offsetWidth * 0.25) / (mag || 1))
  const deadZone = mag < 4
  active.x = deadZone ? 0 : dx
  active.y = deadZone ? 0 : dy
  $(shooting ? 'aimPad' : 'pad').firstChild.style.transform =
    `translate(${dx * scale}px,${dy * scale}px)`
}
function startStick(e) {
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const pad = el !== $('board')
  const active = {
    id: e.pointerId,
    ox: pad ? rect.x + rect.width / 2 : e.clientX,
    oy: pad ? rect.y + rect.height / 2 : e.clientY,
  }
  if (el === $('aimPad')) fireStick = active
  else stick = active
}

export function bindPointers(currentRun) {
  function direction(e) {
    if (!mouseAim(e)) return updateStick(e)
    const run = currentRun()
    if (!run) return
    const r = $('battle').getBoundingClientRect()
    aim = {
      id: e.pointerId,
      x: ((e.clientX - r.x) * run.w) / r.width,
      y: ((e.clientY - r.y) * run.h) / r.height,
    }
  }
  $('game').addEventListener('contextmenu', e => e.preventDefault())
  for (const el of [$('pad'), $('board'), $('aimPad')]) {
    el.addEventListener('pointerdown', e => {
      if (currentRun()?.phase !== 'play' || e.button !== 0 || e.target.closest('button')) return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      // Mouse aim must never claim the movement stick, which takes priority over WASD.
      if (!mouseAim(e)) startStick(e)
      direction(e)
    })
    el.addEventListener('pointermove', e => {
      if (el.hasPointerCapture(e.pointerId)) direction(e)
    })
    el.addEventListener('lostpointercapture', e => {
      if (aim?.id === e.pointerId) aim = null
      if (fireStick?.id === e.pointerId) {
        fireStick = null
        $('aimPad').firstChild.style.transform = ''
      }
      if (stick?.id === e.pointerId) {
        stick = null
        $('pad').firstChild.style.transform = ''
      }
    })
  }
  $('sprint').addEventListener('pointerdown', () => {
    dash = true
  })
}
