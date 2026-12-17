import { sliceGrid, type Draw, type Frame } from '@debuffjp/core'
import type { Run } from '../engine/game.js'
import { drawActors } from './actors.js'
import { art } from './art.js'
import { createHud } from './hud.js'

async function load(file: string) {
  const image = new Image()
  image.src = art(file)
  await image.decode()
  return image
}

export async function loadArt() {
  const [sheet, hall, tower, gates] = await Promise.all(
    ['actors', 'hall', 'tower', 'doors'].map(load),
  )
  return { hall, tower, actors: sliceGrid(sheet, 40, 40), doors: sliceGrid(gates, 64, 64) }
}

function doorFrames(draw: Draw, run: Run, doors: Frame[]) {
  const { w, h } = run
  const centers = [
    [w / 2, 32],
    [w - 32, h / 2 + 8],
    [w / 2, h - 32],
    [32, h / 2 + 8],
  ]
  for (const [side, id] of run.cell.exits.entries()) {
    if (id < 0) continue
    const state = run.cell.cleared ? 1 + Number(run.map[id].cleared) : 0
    const [x, y] = centers[side]
    draw.sprite(doors[3 * side + state], x, y)
  }
}

function lamps({ w, h }: Run) {
  const m = w / 2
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

export function createView(run: Run, assets: Awaited<ReturnType<typeof loadArt>>) {
  const lights = lamps(run)
  const floor = run.w < run.h ? assets.tower : assets.hall
  const colors = ['#fff', '#cbf3ff', '#caffea', '#ffc7cf']
  const hud = createHud(run)
  return (draw: Draw, reduced: boolean) => {
    const shake = reduced ? 0 : Math.round(Math.sin(run.time * 122) * run.shake * 16)
    draw.translate(shake, -shake)
    draw.sprite(floor, 0, 0, { origin: [0, 0], tint: colors[run.floorIndex] })
    doorFrames(draw, run, assets.doors)
    lights.forEach(([x, y], i) => {
      const scaleY = 0.9 + 0.17 * Math.sin(run.time * 10 + i * 7)
      draw.sprite(assets.actors[14], x, y, { scaleY })
    })
    drawActors((id, x, y, scale = 1, alpha = 1, tint = '#fff', flipX = false) => {
      draw.sprite(assets.actors[id], Math.round(x), Math.round(y), {
        scaleX: scale,
        scaleY: scale,
        alpha,
        tint,
        flipX,
      })
    }, run)
    hud(reduced)
  }
}
