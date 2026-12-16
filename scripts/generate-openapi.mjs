import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// openapi-ts replaces apps/web/src/api. Keep hand-written client setup outside that folder.
execFileSync(
  'pnpm',
  ['exec', 'openapi-ts', '-i', './api/openapi.json', '-o', 'apps/web/src/api', '-c', '@hey-api/client-axios'],
  { cwd: root, stdio: 'inherit' },
)
