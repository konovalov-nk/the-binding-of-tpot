import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { offers } from '../dist/engine/offers.js'

let url = process.argv[2]
const dir = url ? '.coherence/runs/published' : '.coherence/runs/browser'
await mkdir(dir, { recursive: true })
let server
if (!url) {
  server = spawn('python3', [
    '-u',
    '-m',
    'http.server',
    '0',
    '--bind',
    '127.0.0.1',
    '--directory',
    'public',
  ])
  const [output] = await once(server.stdout, 'data')
  url = `http://127.0.0.1:${output.toString().match(/port (\d+)/)[1]}/`
  server.stderr.resume()
}
console.log(`Testing ${url}`)
const errors = []
let browser
async function open(mobile, realTime = false) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(5000)
  p.setDefaultNavigationTimeout(30000)
  p.on('console', m => {
    if (m.type() === 'error') console.error(m.text())
  })
  p.on('pageerror', err => errors.push(err.message))
  p.on('response', r => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`)
  })
  // Repeatable room seed; all combat, damage and collisions run in the actual page.
  await p.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = a =>
      a instanceof Uint32Array && a.length === 1 ? a.fill(6) : random(a)
  })
  if (!realTime) {
    await p.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
    await p.clock.pauseAt(new Date('2026-01-01T10:00:02Z'))
  }
  if (url.startsWith('file:')) await p.context().setOffline(true)
  await p.goto(url, { waitUntil: 'networkidle' })
  return p
}
const shot = (p, file) => p.screenshot({ path: `${dir}/${p.en ? 'en-' : ''}${file}.png` })
const button = (p, name) => p.getByRole('button', { name, exact: true })

// Listen at the Web Audio destination with effects muted. The music scheduler uses
// the audio clock, independent of the virtual game clock in campaign tests.
async function soundtrack() {
  const p = await open(false, true)
  await p.evaluate(() => {
    localStorage.setItem('tpot-effects', '0')
    localStorage.setItem('tpot-music', '65')
  })
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser()
        connect.call(this, meter)
        const samples = new Float32Array(meter.fftSize)
        window.peak = () => {
          meter.getFloatTimeDomainData(samples)
          return Math.max(...samples)
        }
      }
      return connect.call(this, target, ...args)
    }
  })
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await p.evaluate(() => typeof window.peak), 'undefined')
  await button(p, 'Начать забег').click()
  await p.waitForFunction(() => window.peak?.() > 0.001)
  await p.keyboard.press('p')
  await p.waitForFunction(() => window.peak() === 0)
  assert.equal(await p.locator('[data-volume=effects]').inputValue(), '0')
  assert.equal(await p.locator('[data-volume=music]').inputValue(), '65')
  await button(p, 'Продолжить').click()
  await p.waitForFunction(() => window.peak() > 0.001)
  await p.close()
  console.log('Web Audio: music signal, pause, saved levels and resume OK')
}

async function setKey(keyboard, held, key, pressed) {
  if (pressed === held.has(key)) return
  if (pressed) {
    held.add(key)
    await keyboard.down(key)
  } else {
    held.delete(key)
    await keyboard.up(key)
  }
}

async function circleStrafe(p, held, step) {
  const a = step * 0.135
  const dx = Math.round(Math.sin(a)),
    dy = Math.round(Math.cos(a))
  for (const [key, pressed] of Object.entries({
    KeyD: dx > 0,
    KeyA: dx < 0,
    KeyW: dy < 0,
    KeyS: dy > 0,
  })) {
    await setKey(p.keyboard, held, key, pressed)
  }
  await p.clock.fastForward(100)
}

async function moveUntilClear(p, stage, id, held, screenshotStep) {
  for (let step = 0; step < 400; step++) {
    await circleStrafe(p, held, step)
    if (step === screenshotStep) await shot(p, `arena-${stage + 1}`)
    if (await p.evaluate(() => !!document.querySelector('dialog[open], #loot button'))) return
  }
  assert.fail(`Combat timeout on floor ${stage + 1}, room ${id}`)
}

async function fight(p, stage, id) {
  const held = new Set()
  await moveUntilClear(p, stage, id, held, id === 0 ? 14 : -1)
  for (const key of held) await p.keyboard.up(key)
  await collectLoot(p, stage, id)
}

async function collectLoot(p, stage, id) {
  if (stage === 3) return
  assert.equal(
    await p.locator('#loot button').count(),
    2,
    `floor ${stage + 1}, room ${id}: ${await p.locator('dialog').textContent()}`,
  )
  if (id === 0) await shot(p, `loot-${stage + 1}`)
  await p.keyboard.press('1')
  await p.clock.fastForward(20)
  assert.equal(await p.locator('#loot button').count(), 0)
}

async function checkStrafePixels(board, mouse) {
  // Inspect the rendered centre lane: the cream kettle must be left of spawn
  // and a cyan tear must have travelled to the right, with auto fire disabled.
  const { moved, shotRight } = await board.evaluate(canvas => {
    const data = canvas.getContext('2d').getImageData(0, 108, 400, 32).data
    let moved = 0,
      shotRight = 0
    const kettle = (x, r, g, b) => x > 135 && x < 180 && r > 240 && g > 225 && b > 150
    const tear = (x, r, g, b) => x > 220 && x < 340 && r < 100 && g > 180 && b > 230
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % 400
      if (kettle(x, data[i], data[i + 1], data[i + 2])) moved++
      if (tear(x, data[i], data[i + 1], data[i + 2])) shotRight++
    }
    return { moved, shotRight }
  })
  assert.ok(
    moved > 30 && shotRight > 5,
    `A + ${mouse ? 'LMB' : 'Right'}: ${moved} kettle pixels, ${shotRight} tear pixels`,
  )
}

async function strafe(p, mouse) {
  const board = p.locator('#battle')
  const rect = await board.boundingBox()
  await p.keyboard.down('KeyA')
  if (mouse) {
    await p.mouse.move(rect.x + rect.width * 0.85, rect.y + (rect.height * 124) / 232)
    await p.mouse.down()
  } else await p.keyboard.down('ArrowRight')
  for (let i = 0; i < 5; i++) await p.clock.fastForward(100)
  await checkStrafePixels(board, mouse)
  await shot(p, mouse ? 'mouse-strafe' : 'strafe')
  await (mouse ? p.mouse.up() : p.keyboard.up('ArrowRight'))
  await p.keyboard.up('KeyA')
}

async function mixControls(p, t) {
  const music = p.getByRole('slider', { name: t('Музыка', 'Music') })
  const effects = p.getByRole('slider', { name: t('Эффекты', 'Effects') })
  await music.press('Home')
  assert.equal(await music.inputValue(), '0')
  assert.equal(await effects.inputValue(), '100')
  await music.fill('35')
  await effects.fill('80')
  await shot(p, 'pause')
}

async function startFromMenu(p, t) {
  if (p.en) {
    await button(p, 'EN').click()
    await p.reload({ waitUntil: 'networkidle' })
    assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  }
  await shot(p, 'menu')
  await button(p, t('Выключить звук', 'Mute')).click()
  await button(p, t('Включить звук', 'Unmute')).click()
  await button(p, t('Чайники', 'Kettles')).click()
  assert.equal(await p.locator('.offer').count(), offers.length)
  if (p.en) assert.doesNotMatch(await p.locator('dialog').innerText(), /[а-яё]/i)
  await button(p, 'Coffeedesk').click()
  assert.equal(await p.locator('.offer').count(), 4)
  await p.keyboard.press('Escape')
  await button(p, t('Начать забег', 'Start run')).click()
  await p.locator('#battle').waitFor()
  assert.equal(await p.locator('#battle').getAttribute('width'), '400')
  await p.keyboard.press('m')
  assert.equal(await p.locator('.floorplan button:enabled').count(), 0)
  await p.keyboard.press('m')
  await p.keyboard.press('Escape')
  await mixControls(p, t)
  await button(p, t('Как играть', 'How to play')).click()
  await button(p, t('Назад', 'Back')).click()
  assert.equal(await p.locator('#heading').innerText(), t('Пауза', 'Pause'))
  assert.equal(await p.locator('[data-volume=music]').inputValue(), '35')
  assert.equal(await p.locator('[data-volume=effects]').inputValue(), '80')
  await button(p, t('Продолжить', 'Resume')).click()
  await p.keyboard.press('f')
}

async function travel(p, stage, id, visited) {
  if (id === 1 && visited.size === 1) {
    const door = p.locator('#gates [data-id="1"]')
    assert.ok(await door.isEnabled())
    await door.click()
    assert.equal(await p.locator('#gates button:enabled').count(), 0)
    await shot(p, `entry-${stage + 1}`)
    return
  }
  if (visited.size) {
    await p.keyboard.press('m')
    if (visited.size === 2) await shot(p, `map-${stage + 1}`)
    await p.locator(`.floorplan [data-id="${id}"]`).click()
  }
}

async function clearFloor(p, stage, route) {
  const visited = new Set()
  for (const id of route) {
    await travel(p, stage, id, visited)
    if (!visited.has(id)) await fight(p, stage, id)
    else {
      assert.equal(await p.locator('#loot button').count(), 0)
      assert.ok(await p.locator('#gates button:enabled').count())
      await shot(p, `return-${stage + 1}`)
    }
    visited.add(id)
  }
  await checkFloorResult(p, stage, visited.size)
}

async function checkFloorResult(p, stage, roomCount) {
  if (stage < 3) {
    await p.keyboard.press('e')
    await p.clock.fastForward(50)
  }
  if (p.en) assert.doesNotMatch(await p.locator('dialog').innerText(), /[а-яё]/i)
  console.log(`Floor ${stage + 1}, ${roomCount} rooms:`, await p.locator('#heading').innerText())
  await shot(p, `result-${stage + 1}`)
}

async function desktop(en) {
  const p = await open(false)
  p.en = en
  const t = (ru, eng) => (en ? eng : ru)
  await startFromMenu(p, t)
  const path = ['Coffeedesk', t('Только кипяток', 'Boil only'), 'Fellow Clyde']
  const routes = [
    [0, 1, 2, 3, 4, 0, 5],
    [0, 1, 2, 3, 0, 4, 1, 5, 6, 7],
    [0, 1, 2, 3, 4, 8, 6, 2, 5, 7, 9],
    [0],
  ]
  for (const [stage, route] of routes.entries()) {
    await clearFloor(p, stage, route)
    if (stage < 3) await p.locator('.pick').filter({ hasText: path[stage] }).click()
  }
  assert.equal(await p.locator('#heading').innerText(), t('Чайник твой!', 'Your kettle!'))
  assert.equal(
    await p.locator('.end a.btn').getAttribute('href'),
    offers.find(o => o.name === 'Fellow Clyde').url,
  )
  await button(p, t('Ещё раз', 'Try again')).click()
  assert.match(await p.locator('#room').innerText(), /1 \/ 4/)
  assert.equal(await p.locator('#health img:not(.empty)').count(), 5)
  await p.keyboard.press('f')
  await strafe(p, en)
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await p.locator('#heading').innerText(), t('Пауза', 'Pause'))
  await button(p, t('English', 'Русский')).click()
  assert.equal(await p.locator('#heading').innerText(), t('Pause', 'Пауза'))
  await button(p, t('Русский', 'English')).click()
  await button(p, t('В меню', 'Menu')).click()
  assert.ok(await p.locator('#menu').isVisible())
  console.log('Desktop: win, store link, restart, pause, help, audio and catalog OK')
  await p.close()
}

async function phone() {
  const p = await open(true)
  await shot(p, 'phone')
  await button(p, 'Начать забег').tap()
  await p.locator('#pad').waitFor()
  assert.ok(
    await p.evaluate(() =>
      ['#room', '#hint', '#health', '#tray span', '#pad i', '#aimPad i'].every(selector => {
        const style = getComputedStyle(document.querySelector(selector))
        return style.pointerEvents === 'none' && style.userSelect === 'none'
      }),
    ),
  )
  await p.locator('#mini').tap()
  await button(p, 'Назад').tap()
  const pad = await p.locator('#pad').boundingBox()
  const right = await p.locator('#aimPad').boundingBox()
  assert.equal(await p.locator('#battle').getAttribute('width'), '264')
  const cdp = await p.context().newCDPSession(p)
  const finger = { x: pad.x + pad.width * 0.8, y: pad.y + pad.height * 0.5 }
  const aim = { x: right.x + right.width * 0.5, y: right.y + right.height * 0.15, id: 2 }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ ...finger, id: 1 }, aim],
  })
  for (let i = 0; i < 6; i++) await p.clock.fastForward(100)
  assert.match(await p.locator('#pad i').getAttribute('style'), /translate/)
  assert.match(await p.locator('#aimPad i').getAttribute('style'), /translate/)
  await shot(p, 'sticks')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await button(p, 'Рывок').tap()
  await p.clock.fastForward(100)
  assert.ok(await p.locator('#sprint.cool').isVisible())
  await shot(p, 'phone-play')
  await button(p, 'Пауза').tap()
  await p.locator('[data-volume=music]').tap()
  assert.notEqual(await p.locator('[data-volume=music]').inputValue(), '45')
  await button(p, 'Продолжить').tap()
  assert.ok(await p.locator('dialog').isHidden())
  console.log('Phone: 390x844, touch movement, dash, pause and resume OK')
  await p.close()
}
try {
  browser = await chromium.launch()
  await soundtrack()
  await Promise.all([desktop(false), desktop(true), phone()])
  assert.deepEqual(errors, [])
  console.log(`Browser OK, screenshots: ${dir}`)
} finally {
  await browser?.close()
  server?.kill()
}
