import { image } from './art.js'
import { t, perk } from './lang.js'

import type { Run } from '../engine/game.js'
import type { Room } from '../engine/floor.js'
import type { Point } from '../engine/arena.js'
import { byId as $ } from './dom.js'
const icons = {
  fan: 'cup',
  power: 'tea',
  burn: 'fire',
  rapid: 'bean',
  frost: 'snow',
  storm: 'gems',
  life: 'heart',
  speed: 'berry',
  pierce: 'coin',
}
function state(run: Run, room: Room) {
  if (room === run.cell) return 'here'
  return room.cleared ? 'clear' : 'unknown'
}
const position = (run: Run, p: Point) => `left:${(100 * p.x) / run.w}%;top:${(100 * p.y) / run.h}%`
export function plan(run: Run, mini = false) {
  const left = Math.min(...run.map.map(c => c.x))
  const top = Math.min(...run.map.map(c => c.y))
  return run.map
    .map(c => {
      const cls = state(run, c)
      const paths = [c.exits[1] >= 0 ? 'east' : '', c.exits[2] >= 0 ? 'south' : ''].join(' ')
      const attrs = `class="${cls} ${paths}" style="grid-area:${1 + c.y - top}/${1 + c.x - left}"`
      if (mini) return `<i ${attrs}></i>`
      const mark = { here: image('pot'), clear: c.rewards.length ? '+' : '✓', unknown: '?' }[cls]
      const name = `${t('Комната', 'Room')} ${c.id + 1}`
      return `<button ${attrs} data-act="travel" data-id="${c.id}" aria-label="${name}" ${run.canTravel(c.id) ? '' : 'disabled'}>${mark}</button>`
    })
    .join('')
}
export function mapHud(run: Run) {
  $('mini').innerHTML = plan(run, true)
  $('mini').ariaLabel = $('mini').title = t('Карта (M)', 'Map (M)')
  $('gates').innerHTML = run.cell.exits
    .map((id, i) => {
      if (id < 0) return ''
      const lock = !run.cell.cleared
      const side = t(['Север', 'Восток', 'Юг', 'Запад'], ['North', 'East', 'South', 'West'])[i]
      const kind = run.map[id].cleared ? t('обратно', 'return') : t('новая комната', 'new room')
      return `<button class="wall-${i}" data-act="travel" data-id="${id}" aria-label="${side}: ${kind}" ${lock ? 'disabled' : ''}></button>`
    })
    .join('')
  $('loot').innerHTML = run.loot
    .map(
      (p, i) =>
        `<button style="${position(run, p)}" data-act="take" data-id="${i}" title="${perk(p.id)}">${image(icons[p.id])}</button>`,
    )
    .join('')
  const rewards = run.loot
    .map((p, i) => `<button data-act="take" data-id="${i}">${i + 1} · ${perk(p.id)}</button>`)
    .join('')
  const next =
    run.complete && !run.boss
      ? `<button data-act="ascend">${t('Этаж', 'Next')} ${run.floorIndex + 2} (E)</button>`
      : ''
  const auto = run.auto ? t('Автоогонь', 'Auto fire') : t('Стрелки: слёзы', 'Arrows: tears')
  const help = matchMedia('(pointer:coarse)').matches
    ? t('Слева ходьба · Справа слёзы', 'Left: move · Right: tears')
    : `${t('WASD: ходьба', 'WASD: move')} · ${auto} · ${t('Пробел: рывок', 'Space: dash')}`
  $('tray').innerHTML =
    rewards + next ||
    `<span>${help}</span><button class="auto" data-act="auto">${t('Авто', 'Auto')} ${run.auto ? 'ON' : 'OFF'} (F)</button>`
}
