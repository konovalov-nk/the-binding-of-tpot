import { Application, Rectangle, Sprite, Texture } from './vendor/pixi.js'
import { dashDelay } from './engine/player.js'
import { drawActors } from './actors.js'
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

function createDoors(app, gates) {
  // Four wall orientations, each with a portcullis and two lit passages.
  return Array.from({ length: 4 }, (_, side) => {
    const textures = [0, 1, 2].map(
      state =>
        new Texture({
          source: gates.source,
          frame: new Rectangle(state * 64, side * 64, 64, 64),
        }),
    )
    const sprite = new Sprite(textures[0])
    sprite.anchor.set(0.5)
    app.stage.addChild(sprite)
    return { sprite, textures }
  })
}

// Reuse sprites in painter's order. Hide any left over from the previous frame.
function spriteBatch(app, sheet) {
  const atlas = Array.from(
    { length: 24 },
    (_, i) =>
      new Texture({
        source: sheet.source,
        frame: new Rectangle((i % 8) * 40, Math.floor(i / 8) * 40, 40, 40),
      }),
  )
  const pool = []
  let count = 0
  function draw(id, x, y, scale = 1, alpha = 1, tint = 0xffffff) {
    let s = pool[count]
    if (!s) {
      s = new Sprite()
      s.anchor.set(0.5)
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
  return function paint(run, lights) {
    count = 0
    lights.forEach(([x, y], i) => {
      draw(14, x, y, 0.9 + 0.17 * Math.sin(run.time * 10 + i * 7)).scale.x = 1
    })
    drawActors(draw, run)
    for (let i = count; i < pool.length; i++) pool[i].visible = false
  }
}

function enter(run, app, floor, hall, tower) {
  const { w, h } = run
  $('frame').classList.toggle('portrait', w < h)
  app.renderer.resize(w, h)
  floor.texture = w < h ? tower : hall
  floor.tint = [0xffffff, 0xcbf3ff, 0xcaffea, 0xffc7cf][run.floorIndex]
  const m = w / 2
  $('room').innerHTML = `<b>${run.floorIndex + 1} / 4</b>${district(run.floorIndex)}`
  return [
    [m - 104, 15],
    [m + 104, 15],
    [11, 64],
    [w - 12, 64],
    [11, h - 59],
    [w - 12, h - 59],
    [m - 83, h - 16],
    [m + 83, h - 16],
  ]
}
function drawDoors(run, doors) {
  for (const [i, id] of run.cell.exits.entries()) {
    const { sprite, textures } = doors[i]
    sprite.visible = id >= 0
    if (!sprite.visible) continue
    const state = run.cell.cleared ? 1 + Number(run.map[id].cleared) : 0
    sprite.texture = textures[state]
    sprite.position.set(
      ...[
        [run.w / 2, 32],
        [run.w - 32, run.h / 2 + 8],
        [run.w / 2, run.h - 32],
        [32, run.h / 2 + 8],
      ][i],
    )
  }
}
function health(p) {
  const hp = p.hp
  $('health').ariaLabel = `${t('Здоровье', 'Health')}: ${hp} / ${p.max}`
  $('health').innerHTML = Array.from({ length: p.max }, (_, i) =>
    image('heart', i < hp ? '' : 'empty'),
  ).join('')
}
function hud(run, reduced) {
  const p = run.hero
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
  const cell = run.cell
  const progress = `${run.map.filter(c => c.cleared).length}/${run.map.length}`
  if (!cell.cleared)
    return `${progress} · ${t('Заперто · Врагов', 'Locked · Enemies')}: ${run.foes.length}`
  if (cell.rewards.length) return t('Выбери одно усиление', 'Pick one upgrade')
  if (run.complete) return t('Этаж пройден!', 'Floor clear!')
  return `${progress} · ${t('В дверь или на карту (M)', 'Door or map (M)')}`
}

// Draw at the resolution of the artwork. CSS scales the whole room by nearest neighbour.
export async function createView() {
  const app = new Application()
  await app.init({
    canvas: $('battle'),
    width: 400,
    height: 232,
    autoStart: false,
    preference: 'canvas',
    roundPixels: true,
    antialias: false,
    background: '#100e24',
  })
  const [sheet, hall, tower, gates] = await Promise.all(
    ['actors', 'hall', 'tower', 'doors'].map(load),
  )
  const floor = new Sprite(hall)
  app.stage.addChild(floor)
  const doors = createDoors(app, gates)
  const paint = spriteBatch(app, sheet)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let lights, cell, mapState, hp

  return function render(run, refresh = false) {
    if (refresh || run.cell !== cell) {
      cell = run.cell
      lights = enter(run, app, floor, hall, tower)
      mapState = hp = null
    }
    const key = `${cell.cleared}-${cell.rewards.length}-${run.auto}`
    if (key !== mapState) {
      drawDoors(run, doors)
      mapHud(run)
      mapState = key
    }
    if (hp !== run.hero.hp || $('health').children.length !== run.hero.max) {
      hp = run.hero.hp
      health(run.hero)
    }
    const shake = reduced ? 0 : Math.round(Math.sin(run.time * 122) * run.shake * 16)
    app.stage.position.set(shake, -shake)
    paint(run, lights)
    app.render()
    hud(run, reduced)
  }
}
