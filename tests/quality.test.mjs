import assert from 'node:assert/strict'
import test from 'node:test'
import { ESLint } from 'eslint'
import { catalogChecker } from '../tools/spec-language.mjs'

test('The catalog check locates missing reasons, ambiguous requirements and long sentences', () => {
  const checkRecord = catalogChecker()
  const spec = { type: 'spec', id: 'SPEC-example', title: 'Door control' }
  const how = 'The door opens when the room is clear.'
  const description = `Why:\nThe hero must fight each enemy.\n\nHow:\n${how}`
  assert.deepEqual(checkRecord({ ...spec, description }), [])
  assert.match(checkRecord({ ...spec, description: how })[0], /SPEC-example.description/)
  const ac = { type: 'acceptance_criterion', id: 'AC-example', title: 'Exit' }
  const intent = `The door should open; the avatar can move. The hero ${'can move '.repeat(15)}now.`
  const errors = checkRecord({ ...ac, intent }).join('\n')
  for (const rule of ['modal-verb', 'semicolon', 'word-list', 'sentence-length']) {
    assert.ok(errors.includes(`[${rule}]`), errors)
  }
  assert.match(errors, /AC-example.intent:1:/)
  const withDictionary = catalogChecker(['exit', 'the', 'door', 'opens'])
  assert.deepEqual(withDictionary({ ...ac, intent: 'The door opens.' }), [])
  assert.match(withDictionary({ ...ac, intent: how })[0], /unknown-word/)
})

// Probe the actual CI configuration in memory. A new ignore pattern, parser
// override or disabled rule must not silently remove these guarantees.
const eslint = new ESLint()

async function violations(filePath, source) {
  const [result] = await eslint.lintText(source, { filePath })
  return result.messages.filter(message => message.severity === 2).map(message => message.ruleId)
}

test('Simulation code rejects presentation and external imports', async () => {
  for (const dependency of ['../client/render.js', '@debuffjp/core', 'plonkjs', 'node:fs']) {
    const errors = await violations('engine/probe.ts', `import '${dependency}'`)
    assert.ok(errors.includes('no-restricted-imports'), dependency)
  }
  assert.deepEqual(await violations('engine/probe.ts', `import './arena.js'`), [])
})

test('SonarJS accepts complexity 5 and rejects 6 in every source area', async () => {
  const files = ['engine/probe.ts', 'client/probe.ts', 'tests/probe.mjs', 'tools/probe.mjs']
  const sample = count => `export function example(value) {
    ${Array.from({ length: count }, (_, i) => `if (value === ${i}) return ${i}`).join('\n')}
    return -1
  }`
  for (const file of files) {
    assert.deepEqual(await violations(file, sample(5)), [], file)
    assert.deepEqual(await violations(file, sample(6)), ['sonarjs/cognitive-complexity'], file)
  }
})
