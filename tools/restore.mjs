import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

// The bootstrap importer omits the required spec_relations.note column.
// Import the ordinary records via the CLI and supply empty notes for edges.
const read = file => readFileSync(file, 'utf8').trim()
const records = read('.coherence/catalog.jsonl')
  .split('\n')
  .map(line => JSON.parse(line))
const rows = records.filter(r => r.type !== 'spec_relation')
const edges = records.filter(r => r.type === 'spec_relation')
const db = read('.coherence/project.toml').match(/^dolt_db_name = "(\w+)"$/m)?.[1]
assert.ok(db && !process.env.DOLT_DB, 'Initialize the project and unset DOLT_DB first')
const port = read(`${process.env.XDG_RUNTIME_DIR}/coherence/dolt.tcp_port`)
const sql = query =>
  execFileSync(
    'dolt',
    [
      '--host',
      '127.0.0.1',
      '--port',
      port,
      '-u',
      'root',
      '-p',
      '',
      '--no-tls',
      '--use-db',
      `${db}_dev`,
      'sql',
      '-r',
      'csv',
      '-q',
      query,
    ],
    { encoding: 'utf8' },
  ).trim()
const value = field => {
  assert.match(field, /^[a-zA-Z0-9_-]+$/)
  return `'${field}'`
}
const links = edges.map(
  e =>
    `(${value(e.id)},${value(e.source_spec_id)},${value(e.target_spec_id)},${value(e.relation_kind)},'',${value(e.created_at)},${value(e.updated_at)})`,
)
const dir = mkdtempSync(join(tmpdir(), 'tpot-'))
try {
  const file = join(dir, 'catalog.jsonl')
  const bootstrap = (...args) =>
    execFileSync('coherence-bootstrap', ['db', ...args], { stdio: 'inherit' })
  bootstrap('export-jsonl', '--env', 'dev', '--out', file)
  assert.ok(!read(file), 'Restore requires an empty dev catalog')
  assert.equal(sql('SELECT COUNT(*) AS n FROM specs'), 'n\n0')
  writeFileSync(file, rows.map(row => JSON.stringify(row)).join('\n') + '\n')
  bootstrap('import-jsonl', '--env', 'dev', '--in', file, '--confirm')
  if (links.length)
    sql(`INSERT INTO spec_relations
    (id,source_spec_id,target_spec_id,relation_kind,note,created_at,updated_at)
    VALUES ${links.join(',')}`)
  bootstrap('export-jsonl', '--env', 'dev', '--out', file)
  assert.deepEqual(
    new Set(
      read(file)
        .split('\n')
        .map(s => JSON.parse(s).id),
    ),
    new Set(records.map(r => r.id)),
  )
} finally {
  rmSync(dir, { recursive: true })
}
