import js from '@eslint/js'
import globals from 'globals'
import sonarjs from 'eslint-plugin-sonarjs'
import parser from '@typescript-eslint/parser'
import ts from '@typescript-eslint/eslint-plugin'

export default [
  { ignores: ['src/assets/vendor/**', 'src/assets/engine/**', 'public/**'] },
  { linterOptions: { noInlineConfig: true } },
  {
    files: [
      'engine/**/*.ts',
      'src/assets/**/*.js',
      'tests/**/*.mjs',
      'tools/**/*.mjs',
      'eslint.config.js',
    ],
    plugins: { sonarjs },
    rules: {
      ...js.configs.recommended.rules,
      'sonarjs/cognitive-complexity': ['error', 5],
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-duplicated-branches': 'error',
      'sonarjs/no-identical-expressions': 'error',
      'max-lines-per-function': ['error', { max: 60, skipBlankLines: true, skipComments: true }],
      'no-nested-ternary': 'error',
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: 'error',
    },
  },
  {
    files: ['engine/**/*.ts'],
    languageOptions: { parser },
    plugins: { '@typescript-eslint': ts },
    rules: {
      ...ts.configs.recommended.rules,
      'no-undef': 'off', // TypeScript resolves names against ES2022, without browser or Node globals.
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!\\./[\\w-]+\\.js$)',
              message: 'Keep simulation imports local to engine/.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'Use static imports inside engine/.' },
      ],
    },
  },
  { files: ['src/assets/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['tests/**/*.mjs', 'tools/**/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['tests/browser.mjs'], languageOptions: { globals: globals.browser } },
]
