import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const task = process.argv[2]

const apiUrl = process.env.VITE_API_URL?.trim()

if (!apiUrl) {
  console.error(
    'Set VITE_API_URL to the Hono function URL before running this script. `sst deploy` prints that url, and sst.config.ts exports it as honoUrl.',
  )
  process.exit(1)
}

const child = spawn('pnpm', ['--filter', 'web', task], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, VITE_API_URL: apiUrl },
})

child.on('exit', (code) => process.exit(code ?? 1))
