import { createRequire } from 'node:module'
import { Chess } from 'chess.js'
import { parseInfo, variationToSan } from '../src/services/engine/stockfish.js'

const require = createRequire(import.meta.url)
const stockfish = require('stockfish')
let busy = false

export function verifiedAnalysis(fen) {
  if (busy) return Promise.reject(new Error('The teacher engine is busy. Please retry.'))
  const game = new Chess(fen)
  busy = true
  return new Promise((resolve, reject) => {
    let engine
    let latest
    let settled = false
    const timer = setTimeout(() => finish(new Error('The teacher engine timed out.')), 15000)
    function finish(error, result) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { engine?.terminate() } catch { /* Engine may still be initializing. */ }
      busy = false
      if (error) reject(error)
      else resolve(result)
    }
    try {
      engine = stockfish('lite-single', raw => {
        // Avoid issuing commands while the engine is delivering output.
        setImmediate(() => {
          const line = String(raw).trim()
          if (settled) return
          if (line === 'uciok') engine.processCommand('isready')
          else if (line === 'readyok') {
            engine.processCommand(`position fen ${fen}`)
            engine.processCommand('go depth 10')
          } else if (line.startsWith('bestmove ')) {
            const bestMove = line.split(' ')[1]
            const side = game.turn() === 'w' ? 1 : -1
            finish(null, {
              bestMove: variationToSan(fen, [bestMove])[0] || null,
              evaluation: latest ? { ...latest.score, value: latest.score.value * side } : null,
              variation: latest ? variationToSan(fen, latest.pv, 6) : [],
              depth: latest?.depth,
            })
          } else {
            const info = parseInfo(line)
            if (info && (!latest || info.depth >= latest.depth)) latest = info
          }
        })
      })
      engine.processCommand('uci')
    } catch (error) { finish(error) }
  })
}
