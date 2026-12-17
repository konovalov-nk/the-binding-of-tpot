import { copyFileSync, mkdirSync } from 'node:fs'

const dir = 'src/assets/vendor'
mkdirSync(dir, { recursive: true })
function copy(path, name) {
  copyFileSync(`node_modules/${path}`, `${dir}/${name}`)
}

// Core, spryte and plonkjs share the debuff contributors' MIT license.
copy('spryte/LICENSE', 'debuff-LICENSE.txt')
for (const font of ['tiny5', 'pixelify-sans']) {
  const pkg = `@fontsource/${font}`
  copy(`${pkg}/LICENSE`, `${font}-LICENSE.txt`)
  for (const script of ['latin', 'latin-ext', 'cyrillic']) {
    const weight = font === 'tiny5' ? 400 : 600
    copy(`${pkg}/files/${font}-${script}-${weight}-normal.woff2`, `${font}-${script}.woff2`)
  }
}
