import { image } from './art.js'
import { t, perk } from './lang.js'

const $ = id => document.getElementById(id)
const icons = { fan:'cup', power:'tea', burn:'fire', rapid:'bean', frost:'snow', storm:'gems', life:'heart', speed:'berry', pierce:'coin' }
const state = (run,c) => c === run.cell ? 'here' : c.cleared ? 'clear' : 'unknown'
const position = (run,p) => `left:${100*p.x/run.w}%;top:${100*p.y/run.h}%`
export function plan(run, mini = false) {
  const left = Math.min(...run.map.map(c => c.x))
  const top = Math.min(...run.map.map(c => c.y))
  return run.map.map(c => {
    const cls = state(run,c)
    const attrs = `class="${cls}" style="grid-area:${1+c.y-top}/${1+c.x-left}"`
    if (mini) return `<i ${attrs}></i>`
    const mark = {here:image('pot'),clear:c.rewards.length ? '+' : '✓',unknown:'?'}[cls]
    return `<button ${attrs} data-act="travel" data-id="${c.id}" ${run.canTravel(c.id) ? '' : 'disabled'}>${mark}</button>`
  }).join('')
}
export function mapHud(run) {
  $('mini').innerHTML = plan(run,true)
  $('mini').ariaLabel = $('mini').title = t('Карта (M)','Map (M)')
  $('gates').innerHTML = run.doors.map(({id},i) => {
    if (id < 0) return ''
    const point = [{x:run.w/2,y:14},{x:run.w-12,y:run.h/2+8},{x:run.w/2,y:run.h-10},{x:12,y:run.h/2+8}][i]
    const lock = !run.cell.cleared
    return `<button style="${position(run,point)}" class="${state(run,run.map[id])}" data-act="travel" data-id="${id}" ${lock ? 'disabled' : ''}>${lock ? '×' : '↑→↓←'[i]}</button>`
  }).join('')
  $('loot').innerHTML = run.loot.map((p,i) =>
    `<button style="${position(run,p)}" data-act="take" data-id="${i}" title="${perk(p.id)}">${image(icons[p.id])}</button>`).join('')
  const rewards = run.loot.map((p,i) =>
    `<button data-act="take" data-id="${i}">${i+1} · ${perk(p.id)}</button>`).join('')
  const next = run.complete && !run.boss ? `<button data-act="ascend">${t('Этаж','Next')} ${run.room+2} (E)</button>` : ''
  const auto = run.auto ? t('Автоогонь','Auto fire') : t('Стрелки: слёзы','Arrows: tears')
  const help = matchMedia('(pointer:coarse)').matches ? t('Слева ходьба · Справа слёзы','Left: move · Right: tears') :
    `${t('WASD: ходьба','WASD: move')} · ${auto} · ${t('Пробел: рывок','Space: dash')}`
  $('tray').innerHTML = rewards + next || `<span>${help}</span><button class="auto" data-act="auto">${t('Авто','Auto')} ${run.auto ? 'ON' : 'OFF'} (F)</button>`
}
