import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from '@typescript-eslint/parser'
import { transformSync } from 'esbuild'
import { formatReport, mutate, writeOut } from 'henka'
import { applyMutant, findMutants } from 'henka/source'

// Keep this first mutation suite small enough to run on every push.
const files = ['engine/input.ts', 'client/music/director.ts']
const suites = ['controls', 'music', 'reels'].map(name => `tests/${name}.test.mjs`)
const output = '.coherence/runs/henka'

// Henka also tests robustness: these edits must leave the suite green.
// Match the resulting line of code, not a line number or an allowed miss count.
const harmless = new Map([
  // Outside the dead zone the dominant component has magnitude >= 4 / sqrt(2).
  [
    'engine/input.ts',
    new Set([
      'if (Math.abs(x) > Math.abs(y)) return directions[x >= 0 ? 1 : 3]',
      'if (Math.abs(x) > Math.abs(y)) return directions[x > 1 ? 1 : 3]',
      'return directions[y >= 0 ? 2 : 0]',
      'return directions[y > 1 ? 2 : 0]',
    ]),
  ],
  [
    'client/music/director.ts',
    new Set([
      'this.random = seeded(Math.imul(seed ^ 0, 0x9e3779b1))', // Different seed salt.
      'const rainFirst = this.random() <= 0.5', // Either episode can win a tie.
      // The generator returns multiples of 2^-32 below 1. None equal 0.3, 0.7 or 1.
      'if (this.random() > changeChance[this.repeats]) {',
    ]),
  ],
])

function expectation(mutant, source) {
  const edit = applyMutant(source, mutant).split('\n')[mutant.line - 1].trim()
  if (!harmless.get(mutant.file)?.has(edit)) return mutant
  return { ...mutant, expect: 'ignored' }
}

// ESLint uses [start, end] ranges. Henka expects the same offsets as fields.
function offsets(node) {
  if (!node?.range) return
  const [start, end] = node.range
  Object.assign(node, { start, end })
  for (const child of Object.values(node)) {
    if (Array.isArray(child)) child.forEach(offsets)
    else offsets(child)
  }
}

function syntax(filePath, source) {
  const program = parse(source, { filePath, range: true, comment: true, tokens: false })
  offsets(program)
  return { program, comments: program.comments, errors: [] }
}

function test(cwd) {
  // A single disposable process lets us kill a mutant that creates an infinite loop.
  const args = ['--test', '--experimental-test-isolation=none', '--test-reporter=tap', ...suites]
  const start = performance.now()
  const result = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    timeout: 5000,
    killSignal: 'SIGKILL',
  })
  if (result.error) throw result.error
  const passed = result.stdout.match(/^ok \d+ - /gm)?.length ?? 0
  const failed = Array.from(result.stdout.matchAll(/^not ok \d+ - (.+)$/gm), match => match[1])
  if (!passed && !failed.length)
    throw new Error(result.stderr || result.stdout || 'No test results')
  if (result.status !== Number(failed.length > 0))
    throw new Error(`Unexpected exit: ${result.status}`)
  return { passed, failed, durationMs: performance.now() - start }
}

function compile(cwd, file, source) {
  const { code } = transformSync(source, { loader: 'ts', target: 'es2022', format: 'esm' })
  writeFileSync(join(cwd, 'dist', file.replace(/\.ts$/, '.js')), code)
}

function adapter(cwd) {
  const sources = new Map(files.map(file => [file, readFileSync(file, 'utf8')]))
  let testCount
  return {
    name: 'node:test',
    baseline() {
      for (const [file, source] of sources) compile(cwd, file, source)
      const clean = test(cwd)
      testCount = clean.passed
      return clean
    },
    mutants() {
      return files.flatMap(file => {
        const found = findMutants(file, sources.get(file), syntax)
        if (!found.length) throw new Error(`No mutations generated for ${file}`)
        return found.map(mutant => expectation(mutant, sources.get(file)))
      })
    },
    run(mutant) {
      const source = sources.get(mutant.file)
      try {
        compile(cwd, mutant.file, applyMutant(source, mutant))
        const result = test(cwd)
        if (result.passed + result.failed.length !== testCount)
          return { unviable: 'Test count changed' }
        return result
      } catch (error) {
        return { unviable: error.message }
      } finally {
        compile(cwd, mutant.file, source)
      }
    },
  }
}

mkdirSync('.coherence/runs', { recursive: true })
const scratch = mkdtempSync('.coherence/runs/mutant-')
try {
  cpSync('dist', join(scratch, 'dist'), { recursive: true })
  cpSync('tests', join(scratch, 'tests'), { recursive: true })
  const report = await mutate(adapter(scratch), { jobs: 1 })
  writeOut(report, output)
  console.log(formatReport(report))
  if (!report.ok || report.counts.unviable) process.exitCode = 1
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
