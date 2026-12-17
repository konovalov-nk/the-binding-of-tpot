import { Run } from './engine/game.js'
import { advance, tick } from './engine/input.js'
import { switchLanguage } from './lang.js'
import { createView } from './render.js'
import { sound, toggle, unlock } from './sound.js'
import { bindPointers, holdKey, readInput, resetInput } from './input.js'
import {
  choose,
  finish,
  help,
  loadError,
  localize,
  mapMenu,
  pauseMenu,
  shop,
  syncIcons,
} from './screens.js'
const $ = id => document.getElementById(id)
const modal = $('modal')

let run,
  render,
  last = 0,
  lag = 0,
  frame = 0

let auto = false
try {
  auto = localStorage.getItem('tpot-auto') === 'on'
} catch {
  /* private window */
}

const ready = createView()

bindPointers(() => run)
function pause(map = false) {
  if (!run || run.phase !== 'play') return
  run.phase = 'paused'
  cancelAnimationFrame(frame)
  resetInput()
  if (map === true) mapMenu(run)
  else pauseMenu(run)
}
function toggleAuto() {
  auto = run.auto = !auto
  try {
    localStorage.setItem('tpot-auto', auto ? 'on' : 'off')
  } catch {
    /* in-memory only */
  }
  if (run.phase === 'paused') pauseMenu(run)
}
function back() {
  if (['pause', 'map'].includes(modal.className)) return play()
  if (run?.phase === 'paused') return pauseMenu(run)
  if (run) return finish(run)
  modal.close()
}
function menu() {
  run = null
  resetInput()
  cancelAnimationFrame(frame)
  modal.close()
  $('game').hidden = true
  for (const id of ['menu', 'tools']) $(id).hidden = false
}
async function start() {
  if (!render) {
    try {
      render = await ready
    } catch {
      return loadError()
    }
  }
  run = new Run(crypto.getRandomValues(new Uint32Array(1))[0], innerHeight > innerWidth, sound)
  run.auto = auto
  for (const id of ['menu', 'tools']) $(id).hidden = true
  $('game').hidden = false
  play()
}
function play() {
  cancelAnimationFrame(frame)
  modal.close()
  resetInput()
  document.activeElement?.blur()
  run.phase = 'play'
  render(run, true)
  last = performance.now()
  lag = 0
  frame = requestAnimationFrame(loop)
}
function loop(now) {
  lag = advance(lag, (now - last) / 1000, () => {
    run.step(tick, { ...readInput(), auto })
  })
  last = now
  render(run)
  if (run.phase === 'play') frame = requestAnimationFrame(loop)
  else if (run.phase === 'choice') choose(run)
  else finish(run)
}
function travel(id) {
  if (!run.canTravel(id)) return
  if (modal.className === 'map' && modal.open) run.phase = 'play'
  if (run.travel(id)) play()
}
function language() {
  switchLanguage()
  localize()
  if (run?.phase === 'paused') pauseMenu(run)
}

async function fullscreen(button) {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen().catch(() => {})
  button.blur()
}

const actions = {
  language,
  auto: toggleAuto,
  start,
  menu,
  back,
  resume: play,
  pause: () => pause(),
  help: () => help(run),
  map: () => (modal.open ? mapMenu(run) : pause(true)),
  travel: button => travel(Number(button.dataset.id)),
  ascend: () => run.ascend(),
  take: button => run.take(Number(button.dataset.id)),
  full: fullscreen,
  sound(button) {
    toggle()
    syncIcons()
    button.blur()
  },
  shop: () => shop(),
  filter: button => shop(button.textContent),
  choose(button) {
    run.choose(Number(button.dataset.index))
    play()
  },
}

document.addEventListener('click', e => {
  const button = e.target.closest('[data-act]')
  if (!button) return
  unlock()
  const action = button.dataset.act
  if (action !== 'sound') sound('click')
  actions[action]?.(button)
})
modal.addEventListener('cancel', e => {
  e.preventDefault()
  if (modal.className === 'end') menu()
  else if (modal.className !== 'choice') back()
})
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (modal.open) return modalKey(e)
  if (!run) return menuKey(e)
  const action = shortcuts[e.code]
  if (!action) return holdKey(e)
  e.preventDefault()
  action()
})
const shortcuts = {
  Escape: pause,
  KeyP: pause,
  KeyM: () => pause(true),
  KeyF: toggleAuto,
  KeyE: () => run.ascend(),
  Digit1: () => run.take(0),
  Digit2: () => run.take(1),
}
function modalKey(e) {
  if (modal.className === 'choice')
    modal.querySelector(`[data-index="${Number(e.key) - 1}"]`)?.click()
  if (modal.className === 'pause' && e.code === 'KeyP') play()
  if (modal.className === 'map' && e.code === 'KeyM') play()
}
function menuKey(e) {
  if (e.key !== 'Enter' || document.activeElement !== document.body) return
  e.preventDefault()
  document.querySelector('[data-act="start"]').click()
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
