import { Application, Rectangle, Sprite, Texture } from './vendor/pixi.js'
import { dashDelay } from './game.js'
import { art, image } from './art.js'
import { district, t } from './lang.js'
import { mapHud } from './map.js'

const $ = id => document.getElementById(id)
async function load(file) {
  const image = new Image()
  image.src = art(file)
  await image.decode()
  const texture = Texture.from(image)
  texture.source.scaleMode = 'nearest'
  return texture
}

// Draw at the resolution of the artwork. CSS scales the whole room by nearest neighbour.
export async function createView() {
  const app = new Application()
  await app.init({
    canvas: $('battle'), width: 400, height: 232, autoStart: false,
    preference: 'canvas', roundPixels: true, antialias: false, background: '#100e24',
  })
  const [sheet, hall, tower, gates] = await Promise.all(['actors', 'hall', 'tower', 'doors'].map(load))
  const atlas = Array.from({ length: 24 }, (_, i) => new Texture({
    source: sheet.source, frame: new Rectangle(i % 8 * 40, Math.floor(i / 8) * 40, 40, 40),
  }))
  const floor = new Sprite(hall)
  app.stage.addChild(floor)
  // Four wall orientations, each with a portcullis and two lit passages.
  const doors = Array.from({length: 4}, (_, side) => {
    const textures = [0,1,2].map(state => new Texture({
      source: gates.source, frame: new Rectangle(state * 64, side * 64, 64, 64),
    }))
    const sprite = new Sprite(textures[0])
    sprite.anchor.set(.5)
    app.stage.addChild(sprite)
    return {sprite,textures}
  })
  const pool = []
  let count, lights, hp, cell, mapState
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function draw(id, x, y, scale = 1, alpha = 1, tint = 0xffffff) {
    let s = pool[count]
    if (!s) {
      s = new Sprite()
      s.anchor.set(.5)
      app.stage.addChild(s)
      pool.push(s)
    }
    count++
    s.texture = atlas[id]
    s.position.set(Math.round(x), Math.round(y))
    s.scale.set(scale)
    s.tint = tint
    s.alpha = alpha
    s.visible = true
    return s
  }
  function enter(run) {
    const { w, h } = run
    $('frame').classList.toggle('portrait', w < h)
    app.renderer.resize(w, h)
    floor.texture = w < h ? tower : hall
    floor.tint = [0xffffff, 0xcbf3ff, 0xcaffea, 0xffc7cf][run.room]
    const m = w / 2
    lights = [[m-104,15],[m+104,15],[11,64],[w-12,64],[11,h-59],[w-12,h-59],[m-83,h-16],[m+83,h-16]]
    $('room').innerHTML = `<b>${run.room + 1} / 4</b>${district(run.room)}`
    cell = run.cell
    mapState = hp = null
  }
  function drawDoors(run) {
    for (const [i,id] of run.cell.exits.entries()) {
      const { sprite, textures } = doors[i]
      sprite.visible = id >= 0
      if (!sprite.visible) continue
      const state = run.cell.cleared ? 1 + Number(run.map[id].cleared) : 0
      sprite.texture = textures[state]
      sprite.position.set(...[[run.w/2,32],[run.w-32,run.h/2+8],[run.w/2,run.h-32],[32,run.h/2+8]][i])
    }
  }
  function hud(run) {
    const p = run.hero
    if (hp !== p.hp || $('health').children.length !== p.max) {
      hp = p.hp
      $('health').ariaLabel = `${t('Здоровье','Health')}: ${hp} / ${p.max}`
      $('health').innerHTML = Array.from({ length: p.max }, (_, i) => image('heart', i < hp ? '' : 'empty')).join('')
    }
    $('dash').firstChild.style.transform = `scaleX(${1 - p.cooldown / dashDelay})`
    $('sprint').classList.toggle('cool', p.cooldown > 0)
    $('flash').style.opacity = reduced ? 0 : run.shake * 4
    const bossAlive = run.boss?.hp > 0
    $('hint').hidden = bossAlive
    $('boss').hidden = !bossAlive
    if (bossAlive) {
      $('boss').firstChild.style.transform = `scaleX(${Math.max(0, run.boss.hp / run.boss.max)})`
    } else {
      const message = hint(run)
      if ($('hint').textContent !== message) $('hint').textContent = message
    }
  }
  function hint(run) {
    const progress = `${run.map.filter(c => c.cleared).length}/${run.map.length}`
    if (!cell.cleared) return `${progress} · ${t('Заперто · Врагов','Locked · Enemies')}: ${run.foes.length}`
    if (cell.rewards.length) return t('Выбери одно усиление','Pick one upgrade')
    if (run.complete) return t('Этаж пройден!','Floor clear!')
    return `${progress} · ${t('В дверь или на карту (M)','Door or map (M)')}`
  }
  function warning(run, e) {
    if (e.warning <= 0) return
    for (let i = 12; i < 104; i += 5) {
      const a = e.x + Math.cos(e.move) * i, b = e.y + Math.sin(e.move) * i
      if (a < 18 || a > run.w - 18 || b < 31 || b > run.h - 18) break
      draw(10, a, b, .34, .8)
    }
  }
  function monster(run,e) {
    const {x,y,type} = e, t = run.time
    const step = Math.floor(t * 6) % 2
    const frame = type === 'berry' ? 6 + Number(e.warning > 0) :
      { sugar:2, tea:4, king:16, bean:18, scale:20, washer:22 }[type] + step
    const size = type === 'king' ? 1.4 : 1
    draw(13, x, y + e.r, size * .85)
    if (e.born > 0) draw(15, x, y, size + e.born * 2)
    warning(run,e)
    const bob = Math.sin(t * 8 + x / 27) * (type === 'tea' ? 3 : 1)
    draw(frame, x, y + bob - 2, size, e.flash > 0 ? .5 : 1 - e.born, e.slow > 0 ? 0x77eaff : 0xffffff)
    if (e.flash > .02) draw(11, x - 5, y - 3, 1.35)
    if (e.wait < .3 && !['berry','sugar'].includes(type)) draw(10, x, y, 1 - e.wait)
  }
  function render(run, refresh = false) {
    if (refresh || run.cell !== cell) enter(run)
    const key = `${cell.cleared}-${cell.rewards.length}-${run.auto}`
    if (key !== mapState) {
      drawDoors(run)
      mapHud(run)
      mapState = key
    }
    count = 0
    const p = run.hero, t = run.time
    const shake = reduced ? 0 : Math.round(Math.sin(t * 122) * run.shake * 16)
    app.stage.position.set(shake, -shake)
    lights.forEach(([x, y], i) => {
      draw(14, x, y, .9 + .17 * Math.sin(t * 10 + i * 7)).scale.x = 1
    })
    for (const b of run.boxes) {
      draw(13, b.x, b.y + 10)
      draw(8, b.x, b.y, 1, b.flash > 0 ? .55 : 1)
    }
    for (const h of run.hearts) draw(12, h.x, h.y + Math.sin(t * 5) * 2, .8)
    for (const e of run.foes) monster(run,e)
    drawHero(run,p,t)
    projectiles(run)
    for (const f of run.particles) draw(f.kind, f.x, f.y, Math.min(.9, f.life * 3.3), .87)
    for (let i = count; i < pool.length; i++) pool[i].visible = false
    app.render()
    hud(run)
  }
  function drawHero(run,p,t) {
    draw(13, p.x, p.y + 10)
    const walking = p.moving && Math.floor(t * 12) % 2
    const faded = p.immune > 0 && Math.floor(t * 12) % 2
    draw(walking ? 1 : 0, p.x, p.y - (walking ? 2 : 1), 1, faded ? .45 : 1).scale.x = -p.facing
    if (run.firing) draw(9,p.x + 17 * run.firing[0],p.y + 17 * run.firing[1],.6,.8)
  }
  function projectiles(run) {
    for (const b of run.shots) {
      const color = run.perks.has('burn') ? 0xffbb60 : 0xffffff
      draw(b.friendly ? 9 : 10, b.x - b.vx * .035, b.y - b.vy * .035, .68, .47)
      draw(b.friendly ? 9 : 10, b.x, b.y, 1, 1, b.friendly ? color : 0xffffff)
    }
  }
  return render
}
