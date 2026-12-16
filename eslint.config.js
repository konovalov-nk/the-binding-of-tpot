import sonarjs from 'eslint-plugin-sonarjs'
import parser from '@typescript-eslint/parser'

export default [
  { ignores: ['src/assets/vendor/**', 'src/assets/engine/**', 'public/**'] },
  {
    files: ['engine/**/*.ts', 'src/assets/**/*.js'],
    languageOptions: { parser },
    plugins: { sonarjs },
    rules: {
      'sonarjs/cognitive-complexity': ['error', 15],
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-duplicated-branches': 'error',
      'no-unreachable': 'error',
      'no-fallthrough': 'error',
      'no-unused-vars': 'error',
    },
  },
]
