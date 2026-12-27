import { Chess } from 'chess.js'
import { toWhiteScore } from './scores.js'

export function parseInfo(line) {
  if (!line.startsWith('info ') || !/\bdepth \d+/.test(line) || !/\bscore (cp|mate) -?\d+/.test(line) || !/\bpv /.test(line)) return null
  if (/\b(upperbound|lowerbound)\b/.test(line)) return null
  const depth = Number(line.match(/\bdepth (\d+)/)[1])
  const [, type, value] = line.match(/\bscore (cp|mate) (-?\d+)/)
  const pv = line.split(/\bpv /)[1].trim().split(/\s+/)
  return { depth, score: { type, value: Number(value) }, pv }
}
export function describeScore(score) {
  if (!score) return '—'
  if (score.type === 'mate') return `M${score.value}`
  return `${score.value > 0 ? '+' : ''}${(score.value / 100).toFixed(2)}`
}
export function variationToSan(fen, moves, limit = 10) {
  const game = new Chess(fen)
  const san = []
  for (const move of moves.slice(0, limit)) {
    try {
      const result = game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] || 'q' })
      san.push(result.san)
    } catch { break }
  }
  return san
}

function createWorker() {
  return new Worker(`${import.meta.env?.BASE_URL || '/'}engines/stockfish-19-lite-single.js`)
}

// A review owns one sequential worker. Failed or cancelled searches discard it.
export function createAnalysisSession() {
  let worker = null, busy = false, closed = false
  return {
    acquire() {
      if (closed || busy) throw new Error('The engine session is unavailable.')
      if (!worker) worker = createWorker()
      busy = true
      return worker
    },
    release(current, failed) {
      if (current !== worker) { current.terminate(); return }
      current.onmessage = null; current.onerror = null
      busy = false
      if (failed) { current.terminate(); worker = null }
    },
    close() {
      closed = true
      if (worker) { worker.terminate(); worker = null }
    },
  }
}
export function analyzePosition(fen, depth, { signal, onInfo, multiPv = 1, session } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
    const turn = new Chess(fen).turn()
    let worker
    try { worker = session ? session.acquire() : createWorker() }
    catch (error) { reject(error); return }
    let latest = null
    const lines = new Map()
    const lineCount = Math.max(1, Math.min(2, Math.round(multiPv) || 1))
    let phase = 'uci'
    let settled = false
    const timeout = setTimeout(() => finish(new Error('Engine timed out. Try a lower depth.')), 90000)
    function cleanup(failed) {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', abort)
      if (session) session.release(worker, failed)
      else worker.terminate()
    }
    function finish(error, result) {
      if (settled) return
      settled = true
      cleanup(Boolean(error))
      if (error) reject(error)
      else resolve(result)
    }
    function abort() { finish(new DOMException('Aborted', 'AbortError')) }
    signal?.addEventListener('abort', abort, { once: true })
    worker.onerror = () => finish(new Error('Could not load the local chess engine.'))
    worker.onmessage = ({ data }) => {
      const line = String(data)
      if (line === 'uciok' && phase === 'uci') {
        phase = 'ready'
        if (session) worker.postMessage('ucinewgame')
        worker.postMessage(`setoption name MultiPV value ${lineCount}`)
        worker.postMessage('isready')
      } else if (line === 'readyok' && phase === 'ready') {
        phase = 'search'
        worker.postMessage(`position fen ${fen}`)
        worker.postMessage(`go depth ${Math.max(1, Math.min(22, Math.round(depth)))}`)
      } else if (phase === 'search') {
        const info = parseInfo(line)
        if (info) {
          const index = Number(line.match(/\bmultipv (\d+)/)?.[1] || 1)
          const normalized = { ...info, score: toWhiteScore(info.score, turn) }
          if (!lines.has(index) || info.depth >= lines.get(index).depth) lines.set(index, normalized)
          if (index === 1 && (!latest || info.depth >= latest.depth)) {
            latest = normalized
            onInfo?.(latest)
          }
        }
        if (line.startsWith('bestmove ')) {
          const bestMove = line.split(' ')[1]
          finish(null, {
            ...latest, bestMove: bestMove === '(none)' ? null : bestMove,
            ...(lineCount > 1 ? { alternatives: [...lines.entries()].filter(([index]) => index > 1).map(([, value]) => value) } : {}),
          })
        }
      }
    }
    worker.postMessage('uci')
  })
}
