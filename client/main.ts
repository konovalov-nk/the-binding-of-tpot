import type { Game } from '@debuffjp/core'
import { Run } from '../engine/game.js'
import { createGame, playScene } from './play.js'
import { switchLanguage } from './lang.js'
import { createView, loadArt } from './render.js'
import { resetMusic, setVolume, sound, syncMusic, toggle, unlock } from './sound.js'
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
import { byId as $, element, modal } from './dom.js'

let run: Run | undefined
let game: Game | undefined

let auto = false
try {
  auto = localStorage.getItem('tpot-auto') === 'on'
} catch {
  /* private window */
}

const ready = loadArt().catch(() => null)

bindPointers(() => run)
function pause(map = false) {
  if (!run || !game || run.phase !== 'play') return
  run.phase = 'paused'
  game.stop()
  syncMusic(run)
  resetInput()
  if (map === true) mapMenu(run)
  else pauseMenu(run)
}
function toggleAuto() {
  if (!run) return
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
  game?.dispose()
  game = run = undefined
  resetMusic()
  syncMusic()
  resetInput()
  modal.close()
  $('game').hidden = true
  for (const id of ['menu', 'tools']) $(id).hidden = false
}
async function start() {
  const assets = await ready
  if (!assets) return loadError()
  game?.dispose()
  resetMusic()
  run = new Run(crypto.getRandomValues(new Uint32Array(1))[0], innerHeight > innerWidth, sound)
  run.auto = auto
  const scene = playScene(run, readInput, createView(run, assets))
  game = createGame(element<HTMLCanvasElement>('#battle'), run, scene, afterFrame)
  for (const id of ['menu', 'tools']) $(id).hidden = true
  $('game').hidden = false
  play()
}
function play() {
  if (!run || !game) return
  modal.close()
  resetInput()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  run.phase = 'play'
  syncMusic(run)
  game.redraw()
  game.start()
}
function afterFrame() {
  if (!run || !game) return
  syncMusic(run)
  if (run.phase === 'play') return
  game.stop()
  if (run.phase === 'choice') choose(run)
  else finish(run)
}
function travel(id: number) {
  if (!run?.canTravel(id)) return
  if (modal.className === 'map' && modal.open) run.phase = 'play'
  if (run.travel(id)) play()
}
function language() {
  switchLanguage()
  localize()
  if (run?.phase === 'paused') pauseMenu(run)
}

async function fullscreen(button: HTMLButtonElement) {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen().catch(() => {})
  button.blur()
}

const actions: Record<string, (button: HTMLButtonElement) => void> = {
  language,
  auto: toggleAuto,
  start,
  menu,
  back,
  resume: play,
  pause: () => pause(),
  help: () => help(run),
  map: () => (modal.open && run ? mapMenu(run) : pause(true)),
  travel: button => travel(Number(button.dataset.id)),
  ascend: () => run?.ascend(),
  take: button => run?.take(Number(button.dataset.id)),
  full: fullscreen,
  sound(button) {
    toggle()
    syncMusic(run)
    syncIcons()
    button.blur()
  },
  shop: () => shop(),
  filter: button => shop(button.innerText),
  choose(button) {
    run?.choose(Number(button.dataset.index))
    play()
  },
}

document.addEventListener('click', e => {
  if (!(e.target instanceof Element)) return
  const button = e.target.closest<HTMLButtonElement>('button[data-act]')
  if (!button?.dataset.act) return
  unlock()
  const action = button.dataset.act
  if (action !== 'sound') clickSound(action)
  actions[action]?.(button)
})
function clickSound(action: string) {
  if (!run && action !== 'start') syncMusic()
  sound('click')
}
modal.addEventListener('input', e => {
  if (!(e.target instanceof HTMLInputElement)) return
  const channel = e.target.dataset.volume
  if (channel !== 'music' && channel !== 'effects') return
  setVolume(channel, e.target.valueAsNumber)
  e.target.style.setProperty('--level', `${e.target.value}%`)
  const output = e.target.nextElementSibling
  if (output) output.textContent = `${e.target.value}%`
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
const shortcuts: Record<string, () => void> = {
  Escape: pause,
  KeyP: pause,
  KeyM: () => pause(true),
  KeyF: toggleAuto,
  KeyE: () => run?.ascend(),
  Digit1: () => run?.take(0),
  Digit2: () => run?.take(1),
}
function modalKey(e: KeyboardEvent) {
  if (modal.className === 'choice')
    modal.querySelector<HTMLButtonElement>(`[data-index="${Number(e.key) - 1}"]`)?.click()
  if (modal.className === 'pause' && e.code === 'KeyP') play()
  if (modal.className === 'map' && e.code === 'KeyM') play()
}
function menuKey(e: KeyboardEvent) {
  if (e.key !== 'Enter' || document.activeElement !== document.body) return
  e.preventDefault()
  element('[data-act="start"]').click()
}
window.addEventListener('blur', () => pause())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  syncMusic(run)
})
