import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { catalogChecker } from './spec-language.mjs'

function liveCatalog() {
  const dir = mkdtempSync(join(tmpdir(), 'tpot-ste-'))
  const path = join(dir, 'catalog.jsonl')
  try {
    execFileSync('coherence-bootstrap', ['db', 'export-jsonl', '--env', 'dev', '--out', path])
    return readFileSync(path, 'utf8')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const dictionary = process.env.STE_DICTIONARY
const checkRecord = catalogChecker(dictionary && JSON.parse(readFileSync(dictionary, 'utf8')))
const file = process.argv[2] ?? '.coherence/catalog.jsonl'
const catalog = file === '--live' ? liveCatalog() : readFileSync(file, 'utf8')
const records = catalog.trim().split('\n').map(JSON.parse)
const count = type => records.filter(row => row.type === type).length
const specs = count('spec')
const criteria = count('acceptance_criterion')
if (!specs || !criteria) throw new Error(`${file}: expected specifications and acceptance criteria`)

const findings = records.flatMap(checkRecord)
for (const finding of findings) console.error(finding)
console.log(`STE: ${specs} specifications, ${criteria} criteria, ${findings.length} findings`)
if (findings.length) process.exitCode = 1
