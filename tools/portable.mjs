import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'

// Keep the normal sitekit build cacheable; embed that same build for file:// play.
const read = file => readFileSync(`public/${file}`, 'utf8')
function uri(path) {
  const mime = path.endsWith('.woff2') ? 'font/woff2' : 'image/png'
  return `data:${mime};base64,${readFileSync(`public/assets/${path}`, 'base64')}`
}
const css = read('assets/style.css').replace(/url\(([^)]+)\)/g, (_, file) => `url(${uri(file)})`)
const art = {}
for (const file of readdirSync('public/assets/art')) {
  if (
    ![
      'warsaw.png',
      'hero.png',
      'scarf.png',
      'gold.png',
      'plum.png',
      'logo.png',
      'steam.png',
    ].includes(file)
  ) {
    art[file.slice(0, -4)] = uri(`art/${file}`)
  }
}
const { outputFiles } = await build({
  entryPoints: ['public/assets/vendor/game.js'],
  bundle: true,
  minify: true,
  write: false,
  format: 'esm',
  define: { 'import.meta.art': JSON.stringify(art) },
})
const licenses = ['debuff', 'pixelify-sans', 'tiny5']
  .map(p => read(`assets/vendor/${p}-LICENSE.txt`))
  .join('\n')
const html = read('index.html')
  .replace(/"\/assets\/(art\/[^"]+)"/g, (_, path) => `"${uri(path)}"`)
  .replace('<link rel="stylesheet" href="/assets/style.css">', () => `<style>${css}</style>`)
  .replace(
    '<script type="module" src="/assets/vendor/game.js"></script>',
    () =>
      `<script type="text/plain">${licenses}</script><script type="module">${outputFiles[0].text}</script>`,
  )
writeFileSync('the-binding-of-tpot.html', html)
console.log(
  `Portable: the-binding-of-tpot.html (${Math.round(Buffer.byteLength(html) / 1024)} KiB)`,
)
