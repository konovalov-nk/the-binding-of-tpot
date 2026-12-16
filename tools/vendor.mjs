import { copyFileSync, mkdirSync, rmSync } from 'node:fs'

const dir = 'src/assets/vendor'
mkdirSync(dir, { recursive: true })
function copy(path, name) {
  copyFileSync(`node_modules/${path}`, `${dir}/${name}`)
}

// pgs.sh serves .mjs as text/plain, which browsers reject for ES modules.
copy('pixi.js/dist/pixi.min.mjs', 'pixi.js')
rmSync(`${dir}/pixi.mjs`, { force: true })
copy('pixi.js/LICENSE', 'pixi-LICENSE.txt')
for (const font of ['tiny5', 'pixelify-sans']) {
  const pkg = `@fontsource/${font}`
  copy(`${pkg}/LICENSE`, `${font}-LICENSE.txt`)
  for (const script of ['latin', 'latin-ext', 'cyrillic']) {
    const weight = font === 'tiny5' ? 400 : 600
    copy(`${pkg}/files/${font}-${script}-${weight}-normal.woff2`, `${font}-${script}.woff2`)
  }
}
