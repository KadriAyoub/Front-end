import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const packageRoot = dirname(require.resolve('stockfish/package.json'))
const destination = 'public/engines'
mkdirSync(destination, { recursive: true })
for (const extension of ['js', 'wasm']) {
  const file = `stockfish-19-lite-single.${extension}`
  copyFileSync(join(packageRoot, 'bin', file), join(destination, file))
}
copyFileSync(join(packageRoot, 'Copying.txt'), join(destination, 'Stockfish-LICENSE.txt'))
