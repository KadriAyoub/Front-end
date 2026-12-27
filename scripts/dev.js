import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const envArgs = existsSync('.env') ? ['--env-file=.env'] : []
const server = spawn(process.execPath, [...envArgs, 'server/index.js'], { stdio: 'inherit' })
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], { stdio: 'inherit' })
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  server.kill(); vite.kill()
  process.exitCode = code
}
server.on('exit', code => { if (!stopping) stop(code || 1) })
vite.on('exit', code => { if (!stopping) stop(code || 0) })
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
