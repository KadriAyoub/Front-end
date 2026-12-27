import { Chess } from 'chess.js'

export function checkRetry(move, bestMove, from, to, promotion = 'q') {
  const game = new Chess(move.before)
  try {
    const played = game.move({ from, to, promotion })
    if (!played) return { legal: false, correct: false }
    return { legal: true, correct: played.lan === bestMove, fen: game.fen(), san: played.san }
  } catch { return { legal: false, correct: false } }
}
export function continuationPosition(fen, pv, step) {
  const game = new Chess(fen)
  const san = []
  for (const uci of pv.slice(0, step)) {
    try {
      const move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' })
      if (!move) break
      san.push(move.san)
    } catch { break }
  }
  return { fen: game.fen(), san }
}
