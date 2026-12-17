import { dashDelay } from '../engine/player.js'
import { image } from './art.js'
import { district, t } from './lang.js'
import { mapHud } from './map.js'

import type { Run } from '../engine/game.js'
import { byId as $, element } from './dom.js'
function health(p: Run['hero']) {
  $('health').ariaLabel = `${t('Здоровье', 'Health')}: ${p.hp} / ${p.max}`
  $('health').innerHTML = Array.from({ length: p.max }, (_, i) =>
    image('heart', i < p.hp ? '' : 'empty'),
  ).join('')
}
function hud(run: Run, reduced: boolean) {
  const p = run.hero
  element('#dash i').style.transform = `scaleX(${1 - p.cooldown / dashDelay})`
  $('sprint').classList.toggle('cool', p.cooldown > 0)
  $('flash').style.opacity = String(reduced ? 0 : run.shake * 4)
  const boss = run.boss
  const bossAlive = boss !== null && boss.hp > 0
  $('hint').hidden = bossAlive
  $('boss').hidden = !bossAlive
  if (bossAlive) {
    element('#boss i').style.transform = `scaleX(${boss.hp / boss.max})`
    return
  }
  const message = hint(run)
  if ($('hint').textContent !== message) $('hint').textContent = message
}
function hint(run: Run) {
  const cell = run.cell
  const progress = `${run.map.filter(c => c.cleared).length}/${run.map.length}`
  if (!cell.cleared)
    return `${progress} · ${t('Заперто · Врагов', 'Locked · Enemies')}: ${run.foes.length}`
  if (cell.rewards.length) return t('Выбери одно усиление', 'Pick one upgrade')
  if (run.complete) return t('Этаж пройден!', 'Floor clear!')
  return `${progress} · ${t('В дверь или на карту (M)', 'Door or map (M)')}`
}

export function createHud(run: Run) {
  $('frame').classList.toggle('portrait', run.w < run.h)
  let cell: Run['cell'] | undefined
  let mapState: string | null = null
  let hp: number | null = null
  let lang: string
  return (reduced: boolean) => {
    if (run.cell !== cell || lang !== document.documentElement.lang) {
      cell = run.cell
      lang = document.documentElement.lang
      $('room').innerHTML = `<b>${run.floorIndex + 1} / 4</b>${district(run.floorIndex)}`
      mapState = hp = null
    }
    const key = `${run.cell.cleared}-${run.cell.rewards.length}-${run.auto}`
    if (key !== mapState) {
      mapHud(run)
      mapState = key
    }
    if (hp !== run.hero.hp || $('health').children.length !== run.hero.max) {
      hp = run.hero.hp
      health(run.hero)
    }
    hud(run, reduced)
  }
}
