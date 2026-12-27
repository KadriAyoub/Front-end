import { Chess } from 'chess.js'

export function reviewCoachContext(move) {
  let bestSan = null
  if (move.bestMove) {
    try {
      const game = new Chess(move.before)
      const uci = move.bestMove
      bestSan = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' })?.san || null
    } catch { /* An unavailable engine move is omitted from the prompt. */ }
  }
  return {
    fen: move.before, afterFen: move.after, playedSan: move.san, playedUci: move.uci,
    bestSan, bestUci: move.bestMove, pv: move.pv, classification: move.type,
    beforeScore: move.beforeScore, afterScore: move.afterScore, loss: move.loss,
  }
}
export function coachReviewUrl(move) {
  const context = reviewCoachContext(move)
  const question = `Explain the move ${move.san} in this position.` +
    (context.bestSan && context.bestSan !== move.san ? ` Why might the engine prefer ${context.bestSan}?` : '')
  return `/teacher?fen=${encodeURIComponent(context.fen)}&question=${encodeURIComponent(question)}`
}
