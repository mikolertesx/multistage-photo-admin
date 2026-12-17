import react from '@repo/eslint-config/react'

export default [
  { ignores: ['src/api/**/*.gen.ts'] },
  ...react,
]
