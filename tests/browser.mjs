import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { offers } from '../src/assets/offers.js'

let url = process.argv[2]
const dir = url ? '.coherence/runs/published' : '.coherence/runs/browser'
await mkdir(dir, { recursive: true })
let server
if (!url) {
  server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1', '--directory', 'public'])
  const [output] = await once(server.stdout, 'data')
  url = `http://127.0.0.1:${output.toString().match(/port (\d+)/)[1]}/`
  server.stderr.resume()
}
console.log(`Testing ${url}`)
const errors = []
let browser
async function open(mobile) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(5000)
  p.setDefaultNavigationTimeout(30000)
  p.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  p.on('pageerror', err => errors.push(err.message))
  p.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`) })
  // Repeatable room seed; all combat, damage and collisions run in the actual page.
  await p.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = a => a instanceof Uint32Array && a.length === 1 ? a.fill(6) : random(a)
  })
  await p.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
  await p.clock.pauseAt(new Date('2026-01-01T10:00:02Z'))
  await p.goto(url, { waitUntil: 'networkidle' })
  return p
}
const shot = (p, file) => p.screenshot({path: `${dir}/${p.en ? 'en-' : ''}${file}.png`})
const button = (p, name) => p.getByRole('button', { name, exact: true })

async function fight(p, stage, id) {
  const held = new Set()
  for (let step=0;step<400;step++) {
    const a = step * .135
    const dx = Math.round(Math.sin(a)), dy = Math.round(Math.cos(a))
    for (const [key, pressed] of Object.entries({KeyD:dx>0, KeyA:dx<0, KeyW:dy<0, KeyS:dy>0})) {
      if (pressed === held.has(key)) continue
      if (pressed) { held.add(key); await p.keyboard.down(key) }
      else { held.delete(key); await p.keyboard.up(key) }
    }
    await p.clock.fastForward(100)
    if (step === 14 && id===0) await shot(p,`arena-${stage+1}`)
    if (await p.evaluate(()=>!!document.querySelector('dialog[open], #loot button'))) break
  }
  for (const key of held) await p.keyboard.up(key)
  if (stage===3) return
  assert.equal(await p.locator('#loot button').count(),2,`floor ${stage+1}, room ${id}: ${await p.locator('dialog').textContent()}`)
  if (id===0) await shot(p,`loot-${stage+1}`)
  await p.keyboard.press('1')
  await p.clock.fastForward(20)
  assert.equal(await p.locator('#loot button').count(),0)
}

async function desktop(en) {
  const p = await open(false)
  p.en = en
  const t = (ru,eng) => en ? eng : ru
  if (en) {
    await button(p,'EN').click()
    await p.reload({waitUntil:'networkidle'})
    assert.equal(await p.locator('html').getAttribute('lang'),'en')
  }
  await shot(p, 'menu')
  await button(p, t('Выключить звук','Mute')).click()
  await button(p, t('Включить звук','Unmute')).click()
  await button(p, t('Чайники','Kettles')).click()
  assert.equal(await p.locator('.offer').count(), offers.length)
  if (en) assert.doesNotMatch(await p.locator('dialog').innerText(),/[а-яё]/i)
  await button(p, 'Coffeedesk').click()
  assert.equal(await p.locator('.offer').count(), 4)
  await p.keyboard.press('Escape')
  await button(p, t('Начать забег','Start run')).click()
  await p.locator('#battle').waitFor()
  assert.equal(await p.locator('#battle').getAttribute('width'),'400')
  await p.keyboard.press('m')
  assert.equal(await p.locator('.floorplan button:enabled').count(),0)
  await p.keyboard.press('m')
  await p.keyboard.press('Escape')
  await button(p, t('Как играть','How to play')).click()
  await button(p, t('Назад','Back')).click()
  assert.equal(await p.locator('#heading').innerText(), t('Пауза','Pause'))
  await button(p,t('Продолжить','Resume')).click()
  await p.keyboard.press('f')
  const path = ['Coffeedesk',t('Только кипяток','Boil only'),'Fellow Clyde']
  const routes = [[0,1,0,2],[0,1,2,3],[0,1,3,0,2,4],[0]]
  for (let stage = 0; stage <= 3; stage++) {
    const visited = new Set()
    for (const id of routes[stage]) {
      if (visited.size) {
        await p.keyboard.press('m')
        if (id===1) await shot(p,`map-${stage+1}`)
        await p.locator(`.floorplan [data-id="${id}"]`).click()
      }
      if (!visited.has(id)) await fight(p,stage,id)
      visited.add(id)
    }
    if (stage<3) {
      await p.keyboard.press('e')
      await p.clock.fastForward(50)
    }
    if (en) assert.doesNotMatch(await p.locator('dialog').innerText(),/[а-яё]/i)
    console.log(`Floor ${stage + 1}, ${visited.size} rooms:`,await p.locator('#heading').innerText())
    await shot(p, `result-${stage + 1}`)
    if (stage < 3) await p.locator('.pick').filter({ hasText: path[stage] }).click()
  }
  assert.equal(await p.locator('#heading').innerText(), t('Чайник твой!','Your kettle!'))
  assert.equal(await p.locator('.end a.btn').getAttribute('href'), offers.find(o => o.name === 'Fellow Clyde').url)
  await button(p, t('Ещё раз','Try again')).click()
  assert.match(await p.locator('#room').innerText(), /1 \/ 4/)
  assert.equal(await p.locator('#health img:not(.empty)').count(), 5)
  await p.keyboard.press('f')
  await p.keyboard.down('KeyA')
  await p.keyboard.down('ArrowRight')
  for (let i=0;i<5;i++) await p.clock.fastForward(100)
  await shot(p,'strafe')
  await p.keyboard.up('KeyA')
  await p.keyboard.up('ArrowRight')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await p.locator('#heading').innerText(), t('Пауза','Pause'))
  await button(p,t('English','Русский')).click()
  assert.equal(await p.locator('#heading').innerText(),t('Pause','Пауза'))
  await button(p,t('Русский','English')).click()
  await button(p, t('В меню','Menu')).click()
  assert.ok(await p.locator('#menu').isVisible())
  console.log('Desktop: win, store link, restart, pause, help, audio and catalog OK')
  await p.close()
}

async function phone() {
  const p = await open(true)
  await shot(p, 'phone')
  await button(p,'Начать забег').tap()
  await p.locator('#pad').waitFor()
  const pad = await p.locator('#pad').boundingBox()
  const right = await p.locator('#aimPad').boundingBox()
  assert.equal(await p.locator('#battle').getAttribute('width'),'264')
  const cdp = await p.context().newCDPSession(p)
  const finger = { x: pad.x + pad.width * .8, y: pad.y + pad.height * .5 }
  const aim = {x:right.x+right.width*.5,y:right.y+right.height*.15,id:2}
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{...finger,id:1},aim] })
  for(let i=0;i<6;i++) await p.clock.fastForward(100)
  assert.match(await p.locator('#pad i').getAttribute('style'), /translate/)
  assert.match(await p.locator('#aimPad i').getAttribute('style'), /translate/)
  await shot(p,'sticks')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await button(p, 'Рывок').tap()
  await p.clock.fastForward(100)
  assert.ok(await p.locator('#sprint.cool').isVisible())
  await shot(p, 'phone-play')
  await button(p,'Пауза').tap()
  await button(p,'Продолжить').tap()
  assert.ok(await p.locator('dialog').isHidden())
  console.log('Phone: 390x844, touch movement, dash, pause and resume OK')
  await p.close()
}
try {
  browser = await chromium.launch()
  await Promise.all([desktop(false), desktop(true), phone()])
  assert.deepEqual(errors, [])
  console.log(`Browser OK, screenshots: ${dir}`)
} finally {
  await browser?.close()
  server?.kill()
}
