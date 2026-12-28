import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const envArgs = existsSync('.env') ? ['--env-file=.env'] : []
const server = spawn(process.execPath, [...envArgs, 'server/index.js'], { stdio: 'inherit' })
// Vite shuts down when stdin closes. Keep its stdin open when npm or a
// process manager launches this script without an interactive terminal.
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
  stdio: ['pipe', 'inherit', 'inherit'],
})
let stopping = false
function stop(code = 0) {
  if (stopping) return
  stopping = true
  server.kill(); vite.kill()
  process.exitCode = code
}
server.on('error', error => { console.error('Teacher server failed to start:', error); stop(1) })
vite.on('error', error => { console.error('Vite failed to start:', error); stop(1) })
server.on('exit', (code, signal) => {
  if (!stopping) { console.error('Teacher server exited:', code ?? signal); stop(code || 1) }
})
vite.on('exit', (code, signal) => {
  if (!stopping) { console.error('Vite exited:', code ?? signal); stop(code || 1) }
})
process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
