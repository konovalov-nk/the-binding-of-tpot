import { Run } from './game.js'
import { advance, cardinal, controls, tick } from './engine/input.js'
import { district, t, switchLanguage, perk, detail, title, deliveryText } from './lang.js'
import { plan } from './map.js'
import { checked, cost, offers, specs, stores, finalists } from './offers.js'
import { createView } from './render.js'
import { isOn, sound, toggle, unlock } from './sound.js'
import { image } from './art.js'

const $ = id => document.getElementById(id)
const modal = $('modal')
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
const btn = (act, label, gold = false) => `<button class="btn${gold ? ' gold' : ''}" data-act="${act}">${label}</button>`
const shopBtn = () => btn('shop', `${icon('bag')} ${t('Чайники','Kettles')}`)
const menuBtn = () => btn('menu', t('В меню','Menu'))
const startBtn = () => btn('start', `${icon('play')} ${t('Начать забег','Start run')}`, true)
const retry = () => btn('start', `${icon('play')} ${t('Ещё раз','Try again')}`, true)
const outbound = 'target="_blank" rel="noopener noreferrer"'
const type = item => item.adjustable ? t('С регулировкой','Adjustable') : t('Только кипяток','Boil only')
const note = () => t(`В наличии на ${checked}. Уточни цену и срок доставки по индексу в магазине.`,
  `In stock on ${checked}. Check price and delivery date with your postcode at checkout.`)

let run, render, last = 0, lag = 0, frame = 0
const keys = new Set()
let stick, fireStick, aim, dash = false
let auto = false
try { auto = localStorage.getItem('tpot-auto') === 'on' } catch { /* private window */ }
const touch = matchMedia('(pointer:coarse)')
const ready = createView()

for (let i = 0; i < 36; i++) {
  const mote = document.createElement('i')
  const star = i < 14
  if (star) mote.className = 'star'
  mote.style.left = `${star ? 18 + Math.random() * 450 : 216 + Math.random() * 254}em`
  mote.style.top = `${star ? Math.random() * 90 : 140 + Math.random() * 97}em`
  mote.style.animationDelay = `-${Math.random() * 6}s`
  $('fireflies').append(mote)
}

function syncIcons() {
  const expanded = !!document.fullscreenElement
  for (const [action, label, name] of [
    ['full', expanded ? t('Свернуть','Exit fullscreen') : t('На весь экран','Fullscreen'), expanded ? 'exit' : 'full'],
    ['sound', isOn() ? t('Выключить звук','Mute') : t('Включить звук','Unmute'), isOn() ? 'sound' : 'mute'],
  ]) {
    for (const b of document.querySelectorAll(`[data-act="${action}"]`)) {
      b.title = b.ariaLabel = label
      b.innerHTML = icon(name)
    }
  }
}
function localize() {
  document.documentElement.lang = t('ru','en')
  document.title = `The Binding of Tpot — ${t('Ночная Варшава','Warsaw by Night')}`
  const text = (selector, label) => { document.querySelector(selector).lastChild.textContent = label }
  text('.location',t('Варшава','Warsaw'))
  text('nav [data-act="start"]',t('Начать забег','Start run'))
  text('nav [data-act="shop"]',t('Чайники','Kettles'))
  text('nav [data-act="help"]',t('Как играть','How to play'))
  text('#tools [data-act="language"] span',t('EN','RU'))
  text('#dash span',t('Рывок','Dash'))
  text('#sprint',t('Рывок','Dash'))
  text('#boss span',t('Король накипи','Limescale King'))
  const pause = document.querySelector('[data-act="pause"]')
  pause.ariaLabel = pause.title = t('Пауза','Pause')
  document.querySelector('nav').ariaLabel = t('Главное меню','Main menu')
  $('game').ariaLabel = t('Забег','Run')
  $('battle').ariaLabel = t('WASD: движение. Стрелки: слёзы. Пробел: рывок.','WASD: move. Arrows: tears. Space: dash.')
  $('pad').ariaLabel = t('Движение','Move')
  $('aimPad').ariaLabel = t('Стрельба','Shoot')
  syncIcons()
}
localize()
if (!document.fullscreenEnabled) document.querySelector('[data-act="full"]').hidden = true
document.addEventListener('fullscreenchange', syncIcons)

function show(page, title, body, closable = false) {
  modal.className = page
  modal.innerHTML = `
    ${closable ? `<button class="square" aria-label="${t('Закрыть','Close')}" data-act="back">${icon('close')}</button>` : ''}
    <h2 tabindex="-1" id="heading">${title}</h2>${body}`
  if (!modal.open) modal.showModal()
  $('heading').focus({ preventScroll: true })
  modal.scrollTop = 0
}
function help() {
  const movement = touch.matches
    ? t('Левый стик — ходьба. Правый — огонь. Рывок позволяет уклониться. Нажми мини-карту для перехода.',
      'Left stick to move, right stick to fire. Dash to dodge. Tap the minimap to travel.')
    : `<div><span>WASD</span>${t('Движение','Move')}</div>
       <div><span>← ↑ ↓ →</span>${t('Держи для стрельбы слезами','Hold to fire tears')}</div>
       <div><span>${t('Пробел','Space')}</span>${t('Рывок сквозь врагов','Dash through enemies')}</div>
       <div><span>${t('ЛКМ','Mouse')}</span>${t('Прицел · F — автоогонь','Aim · F for auto fire')}</div>
       <div><span>Esc / P · M</span>${t('Пауза · Карта','Pause · Map')}</div>`
  const enemies = ['sugar','tea','berry','bean','scale','washer']
  const names = t(['Сахар догоняет','Пакетик стреляет','Ягода таранит','Кофе бьёт дважды','Накипь бьёт по кругу','Посудомойка бьёт веером'],
    ['Sugar chases','Tea bag snipes','Berry charges','Espresso fires twice','Scale fires rings','Washer sprays'])
  show('help', t('Как играть','How to play'), `
    <p>${t('Победи Короля накипи и выбери чайник с доставкой по Варшаве.','Beat the Limescale King and find a kettle for home delivery in Warsaw.')}</p>
    <div class="enemies">${enemies.map((id,i)=>`<span>${image(id)}${names[i]}</span>`).join('')}</div>
    <div class="controls">${movement}</div>
    <p>${t('Золотой свет ведёт к врагам, бирюзовый — в знакомую комнату. Возвращайся за оставленной добычей через двери или с карты.',
      'Gold leads to enemies, teal to a cleared room. Return for loot through a door or via the map.')}</p>
    <p>${t('Разбей ящик, чтобы найти сердце. Зачисти комнату, подбери одно усиление (1/2) и иди в дверь. Повторы складываются. Зачисти этаж целиком и выбери фильтр с бонусом (E).',
      'Break crates for hearts. Clear a room, take one upgrade (1/2) and enter a door. Duplicates stack. Clear the whole floor to choose a kettle filter with a bonus (E).')}</p>
    <div class="row">${run ? btn('back',t('Назад','Back')) : startBtn()}</div>`, true)
}
function delivery(store) {
  return `<a ${outbound} href="${stores[store].terms}">${store}: ${deliveryText(store,stores[store].delivery)}</a>`
}
function shop(filter = t('Все','All')) {
  const all = t('Все','All')
  const results = offers.filter(o => filter === all || o.store === filter).sort((a,b) => a.price - b.price)
  show('shop', t('Чайники','Kettles'), `
    <p>${t('От 1,5 л · Курьером на дом по Варшаве','1.5 L and up · Home delivery in Warsaw')}</p>
    <div class="note">${note()}</div>
    <div class="filters">${[all, ...Object.keys(stores)].map(s =>
      `<button data-act="filter" aria-pressed="${s === filter}">${s}</button>`).join('')}</div>
    <div class="offers">${results.map(o => `
      <a class="offer" ${outbound} href="${o.url}">
        ${image(`kettle-${o.id}`)}
        <h3>${o.name}</h3>
        <div>${specs(o)}</div>
        <small>${type(o)} · ${detail(o)}</small>
        <strong>${cost(o)} ${icon('external')}</strong>
        <span class="brand">${o.store}</span>
      </a>`).join('')}</div>
    <small>${t('Доставка на дом','Home delivery')} (Kurier):</small>
    ${Object.keys(stores).filter(s => filter === all || s === filter).map(s =>
      `<div class="delivery">${delivery(s)}</div>`).join('')}
    <div class="row">${btn('back', t('Назад','Back'))}</div>`, true)
}
function choose() {
  const question = t(['Какой бюджет?', 'Как нагревать воду?', 'Кого берём к боссу?'],
    ['What’s your budget?', 'How should it heat?', 'Pick your kettle'])[run.room]
  const subtitle = t('Выбери фильтр и бонус. После босса получишь ссылку на товар.',
    'Pick a filter and a bonus. Defeat the boss to get your product link.')
  show('choice', question, `
    <div class="eyebrow">${district(run.room)} · ${t('Этаж пройден!','Floor clear!')}</div>
    <p>${subtitle}</p>
    <div class="options">${run.choices.map(({item, id}, i) => `
      <button class="pick" data-act="choose" data-index="${i}">
        <kbd>${i + 1}</kbd>
        ${image(item.icon || `kettle-${item.id}`)}
        <div class="item">
          <h3>${title(item)}</h3>
          ${item.store ? `<div>${specs(item)}<br>${item.store} · ${cost(item)}</div>` : ''}
          <small>${detail(item)}</small>
          ${run.room === 1 ? `<small>${finalists(run.picks[0], i).map(o => `${o.name} · ${cost(o)}`).join('<br>')}</small>` : ''}
        </div>
        <span class="perk">${perk(id)}</span>
      </button>`).join('')}</div>
    <small>${t('На новом этаже восстановится одно сердце.','Recover one heart on the next floor.')}</small>
    <div><button class="leave" data-act="menu">${t('Завершить забег','End run')}</button></div>`)
}
function finish() {
  const stats = `<div class="results">${t('Побеждено','Defeated')}: ${run.kills} · ${t('Время','Time')}: ${Math.floor(run.elapsed / 60)}:${String(Math.floor(run.elapsed % 60)).padStart(2,'0')}</div>`
  if (run.phase === 'dead') {
    show('end', t('Вода выкипела!','Boiled dry!'), `
      ${image('king','trophy')}<p>${run.room + 1} / 4 · ${district(run.room)}</p>
      ${stats}<p>${t('Держи стрелки для стрельбы или включи автоогонь (F). Рывок даёт неуязвимость.','Hold arrows to shoot or enable auto fire (F). Dash to dodge damage.')}</p>
      <div class="row">${retry()}${shopBtn()}${menuBtn()}</div>`)
    return
  }
  const o = run.product
  show('end', t('Чайник твой!','Your kettle!'), `
    <p>${t('Король накипи повержен!','Limescale King defeated!')}</p>
    ${stats}
    <div class="winner">${image(`kettle-${o.id}`)}
      <div><h3>${o.name}</h3>${specs(o)}<br>${type(o)}
      <small>${detail(o)}</small><strong>${cost(o)}</strong></div>
    </div>
    <div>${t('Варшава · Доставка на дом','Warsaw · Home delivery')}</div>
    <div class="delivery">${delivery(o.store)}</div>
    <small>${note()}</small>
    <div class="row"><a class="btn gold" ${outbound} href="${o.url}">${t('В магазин','Shop')} · ${o.store} ${icon('external')}</a></div>
    <div class="row">${retry()}${shopBtn()}${menuBtn()}</div>`)
}
function pause(map = false) {
  if (!run || run.phase !== 'play') return
  run.phase = 'paused'
  cancelAnimationFrame(frame)
  resetInput()
  if (map === true) mapMenu()
  else pauseMenu()
}
function mapMenu() {
  const lock = t('Заперто до победы над всеми врагами','Locked until all enemies are defeated')
  const guide = t('Выбери соседнюю или зачищенную комнату','Choose an adjacent or cleared room')
  show('map',district(run.room),`
    <p>${run.cell.cleared ? guide : lock}</p>
    <div class="eyebrow">${t('Зачищено','Cleared')}: ${run.map.filter(c=>c.cleared).length} / ${run.map.length}</div>
    <div class="floorplan">${plan(run)}</div>
    <small>${t('? враги · ✓ чисто · + добыча','? enemies · ✓ clear · + loot')}</small>
    <div class="row">${btn('resume',t('Назад','Back'))}</div>`, true)
}
function toggleAuto() {
  auto = run.auto = !auto
  try { localStorage.setItem('tpot-auto', auto ? 'on' : 'off') } catch { /* in-memory only */ }
  if (run.phase === 'paused') pauseMenu()
}
function pauseMenu() {
  show('pause', t('Пауза','Pause'), `
    <p>${district(run.room)} · ${run.room + 1} / 4</p>
    <div class="buffs">${[...run.perks].map(([id,n]) => `${perk(id)} ×${n}`).join('<br>')}</div>
    <div class="row">${btn('resume', t('Продолжить','Resume'), true)}${btn('map',t('Карта','Map'))}</div>
    <div class="row">${btn('auto',`${t('Автоогонь','Auto fire')}: ${auto ? 'ON' : 'OFF'}`)}${btn('language',t('English','Русский'))}</div>
    <div class="row">${btn('help',t('Как играть','How to play'))}${menuBtn()}</div>`, true)
}
function back() {
  if (['pause','map'].includes(modal.className)) return play()
  if (run?.phase === 'paused') return pauseMenu()
  if (run) return finish()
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
    try { render = await ready }
    catch {
      return show('help', t('Не загрузилась арена','Arena failed to load'), `<p>${t('Обнови страницу.','Reload to retry.')}</p><div class="row">${shopBtn()}</div>`, true)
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
  render(run,true)
  last = performance.now()
  lag = 0
  frame = requestAnimationFrame(loop)
}
function loop(now) {
  const keyboard = controls(keys)
  const {x,y} = stick || keyboard
  const fire = fireStick ? cardinal(fireStick.x,fireStick.y) : keyboard.fire
  lag = advance(lag,(now - last) / 1000, () => {
    run.step(tick, { x, y, aim, fire, dash, auto })
    dash = false
  })
  last = now
  render(run)
  if (run.phase === 'play') frame = requestAnimationFrame(loop)
  else if (run.phase === 'choice') choose()
  else finish()
}
function travel(id) {
  if (!run.canTravel(id)) return
  if (modal.className === 'map' && modal.open) run.phase = 'play'
  if (run.travel(id)) play()
}
function language() {
  switchLanguage()
  localize()
  if (run?.phase === 'paused') pauseMenu()
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]')
  if (!b) return
  unlock()
  if (b.dataset.act !== 'sound') sound('click')
  switch (b.dataset.act) {
    case 'language': language(); break
    case 'auto': toggleAuto(); break
    case 'map': if (modal.open) mapMenu(); else pause(true); break
    case 'travel': travel(Number(b.dataset.id)); break
    case 'ascend': run.ascend(); break
    case 'take': run.take(Number(b.dataset.id)); break
    case 'sound': toggle(); syncIcons(); b.blur(); break
    case 'full':
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen().catch(() => {})
      b.blur()
      break
    case 'start': start(); break
    case 'menu': menu(); break
    case 'help': help(); break
    case 'shop': shop(); break
    case 'filter': shop(b.textContent); break
    case 'choose': run.choose(Number(b.dataset.index)); play(); break
    case 'pause': pause(); break
    case 'resume': play(); break
    case 'back': back(); break
  }
})
modal.addEventListener('cancel', e => {
  e.preventDefault()
  if (modal.className === 'end') menu()
  else if (modal.className !== 'choice') back()
})
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (modal.open) {
    if (modal.className === 'choice') modal.querySelector(`[data-index="${Number(e.key) - 1}"]`)?.click()
    if (modal.className === 'pause' && e.code === 'KeyP') play()
    if (modal.className === 'map' && e.code === 'KeyM') play()
    return
  }
  handleKey(e)
})
function handleKey(e) {
  if (!run) {
    if (e.key === 'Enter' && document.activeElement === document.body) {
      e.preventDefault()
      document.querySelector('[data-act="start"]').click()
    }
    return
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    pause()
    return
  }
  if (e.code === 'KeyM') return pause(true)
  if (e.code === 'KeyF') return toggleAuto()
  if (e.code === 'KeyE') return run.ascend()
  if (e.code === 'Digit1' || e.code === 'Digit2') return run.take(Number(e.code.at(-1))-1)
  if (e.code.startsWith('Arrow')) e.preventDefault()
  if (e.code === 'Space') {
    e.preventDefault()
    dash = true
  }
  keys.add(e.code)
}
document.addEventListener('keyup', e => keys.delete(e.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

function resetInput() {
  keys.clear()
  aim = stick = fireStick = null
  dash = false
  $('pad').firstChild.style.transform = ''
  $('aimPad').firstChild.style.transform = ''
}
const mouseAim = e => e.pointerType === 'mouse' && e.currentTarget === $('board')
function direction(e) {
  if (mouseAim(e)) {
    const r = $('battle').getBoundingClientRect()
    aim = { id: e.pointerId, x: (e.clientX - r.x) * run.w / r.width, y: (e.clientY - r.y) * run.h / r.height }
    return
  }
  const shooting = e.currentTarget === $('aimPad')
  const active = shooting ? fireStick : stick
  if (active?.id !== e.pointerId) return
  const dx = e.clientX - active.ox, dy = e.clientY - active.oy
  const mag = Math.hypot(dx, dy)
  const scale = Math.min(1, $('pad').offsetWidth * .25 / (mag || 1))
  active.x = mag < 4 ? 0 : dx
  active.y = mag < 4 ? 0 : dy
  $(shooting ? 'aimPad' : 'pad').firstChild.style.transform = `translate(${dx * scale}px,${dy * scale}px)`
}
$('game').addEventListener('contextmenu', e => e.preventDefault())
for (const el of [$('pad'), $('board'), $('aimPad')]) {
  el.addEventListener('pointerdown', e => {
    if (run?.phase !== 'play' || e.button !== 0 || e.target.closest('button')) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    // Mouse aim must never claim the movement stick, which takes priority over WASD.
    if (mouseAim(e)) return direction(e)
    const rect = el.getBoundingClientRect()
    const pad = el !== $('board')
    const active = { id: e.pointerId, ox: pad ? rect.x + rect.width / 2 : e.clientX, oy: pad ? rect.y + rect.height / 2 : e.clientY }
    if (el === $('aimPad')) fireStick = active
    else stick = active
    direction(e)
  })
  el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) direction(e) })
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
$('sprint').addEventListener('pointerdown', () => { dash = true })
