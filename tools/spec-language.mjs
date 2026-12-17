import {
  ProseLinter,
  baseConfig,
  buildLexicon,
  parseDictionary,
} from '@mark1russell7/ste-lint/core'

// Use the pinned Issue 9 writing rules. The two section names and the
// project terms are local conventions, not requirements of ASD-STE100.
const config = baseConfig({
  wordList: [
    { match: ['buff', 'power-up'], suggest: 'upgrade' },
    { match: ['avatar'], suggest: 'hero' },
  ],
})

export function catalogChecker(dictionary) {
  const words = dictionary ? parseDictionary(dictionary, 'STE_DICTIONARY') : undefined
  const linter = new ProseLinter(config, buildLexicon(config, words))
  return row => checkRecord(row, (field, text) => checkField(linter, row.id, field, text))
}

function checkField(linter, id, field, text) {
  const key = `${id}.${field}`
  if (!text?.trim()) return [`${key}: missing text`]
  if (!/[a-z]/i.test(text) || /\p{Script=Cyrillic}/u.test(text))
    return [`${key}: use English prose`]
  // Indentation in exported text must not turn a paragraph into a Markdown code block.
  const prose = field === 'title' ? `# ${text}` : text.replace(/^[ \t]+/gm, '')
  const findings = linter.lintText(prose, 'record.md')
  return findings.map(d => `${key}:${d.line}:${d.column} [${d.ruleId}] ${d.message}`)
}

function description({ id, description }, check) {
  const sections = description?.split('\n\nHow:\n') ?? []
  if (sections.length !== 2 || !sections[0].startsWith('Why:\n')) {
    return [`${id}.description: use Why: and How: sections with a blank line between them`]
  }
  return [...check('Why', sections[0].slice(5)), ...check('How', sections[1])]
}

function checkRecord(row, check) {
  if (row.type === 'spec') return [...check('title', row.title), ...description(row, check)]
  if (row.type === 'acceptance_criterion') {
    return [...check('title', row.title), ...check('intent', row.intent)]
  }
  return row.note ? check('note', row.note) : []
}
