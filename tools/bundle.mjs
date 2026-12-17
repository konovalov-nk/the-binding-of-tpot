import { build, context } from 'esbuild'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const watch = process.argv.includes('--watch')
const options = {
  entryPoints: ['client/main.ts'],
  outfile: 'src/assets/vendor/game.js',
  format: 'esm',
  bundle: true,
  minify: !watch,
  define: { 'import.meta.env': JSON.stringify({ DEV: watch }) },
}

if (watch) {
  const bundler = await context(options)
  await bundler.rebuild()
  await bundler.watch()
  const server = spawn('sitekit', ['dev'], { stdio: 'inherit' })
  const [code] = await once(server, 'exit')
  await bundler.dispose()
  process.exitCode = code ?? 0
} else await build(options)
