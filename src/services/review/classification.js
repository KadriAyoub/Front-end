import { Chess } from 'chess.js'
import { moverLoss, moveAccuracy, scoreCp, scoreSign } from './evaluation.js'

export const classifications = {
  brilliant: { name: 'Brilliant', symbol: '!!', color: '#59d9bd' },
  great: { name: 'Great', symbol: '!', color: '#70b7ff' },
  best: { name: 'Best', symbol: '★', color: '#91c86a' },
  excellent: { name: 'Excellent', symbol: '!', color: '#a9cb84' },
  good: { name: 'Good', symbol: '✓', color: '#a6b69a' },
  book: { name: 'Book', symbol: '📖', color: '#c5ad89' },
  inaccuracy: { name: 'Inaccuracy', symbol: '?!', color: '#e9bd58' },
  mistake: { name: 'Mistake', symbol: '?', color: '#ec9155' },
  miss: { name: 'Miss', symbol: '⨯', color: '#e78aab' },
  blunder: { name: 'Blunder', symbol: '??', color: '#ed6565' },
  forced: { name: 'Forced', symbol: '→', color: '#a2a9ba' },
}

const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
function material(game, side) {
  return game.board().flat().reduce((sum, piece) => sum + (piece ? values[piece.type] * (piece.color === side ? 1 : -1) : 0), 0)
}
function sacrificeEvidence(move, analysis) {
  if (analysis?.pv?.length < 3 || analysis?.pv?.[0] !== move.uci) return false
  if (scoreCp(analysis.score) * (move.mover === 'w' ? 1 : -1) < -50) return false
  const game = new Chess(move.before)
  const initial = material(game, move.mover)
  try {
    if (game.isAttacked(move.from, move.mover === 'w' ? 'b' : 'w')) return false
    const first = game.move({ from: move.from, to: move.to, promotion: move.uci[4] || 'q' })
    if (first.piece === 'p' || first.piece === 'k' || first.captured) return false
    const reply = analysis.pv[1]
    if (!reply) return false
    const capture = game.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] || 'q' })
    if (!capture.captured || capture.to !== first.to) return false
    const next = analysis.pv[2]
    if (next) game.move({ from: next.slice(0, 2), to: next.slice(2, 4), promotion: next[4] || 'q' })
    return initial - material(game, move.mover) >= 2
  } catch { return false }
}
function favorableMate(score, mover) {
  return score?.type === 'mate' && scoreSign(score) === (mover === 'w' ? 1 : -1)
}
// Require a legal forcing follow-up, rather than treating any capture as a combination.
function tacticalLine(fen, pv, firstMove) {
  if (!firstMove || pv?.length < 3 || pv?.[0] !== firstMove) return false
  try {
    const game = new Chess(fen)
    const line = pv.slice(0, 3).map(uci => game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }))
    return Boolean((line[0].captured || /[+#]/.test(line[0].san)) && (line[2].captured || /[+#]/.test(line[2].san)))
  } catch { return false }
}
function verifiedMateLine(move, before) {
  if (!before.pv?.length || before.pv[0] !== before.bestMove) return false
  try {
    const game = new Chess(move.before)
    for (const uci of before.pv) game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' })
    return game.isCheckmate() && game.turn() !== move.mover
  } catch { return false }
}
function forcingOpportunity(move, before, after, loss) {
  const sign = move.mover === 'w' ? 1 : -1
  const a = scoreCp(before.score), b = scoreCp(after.score)
  return before.score.type === 'cp' && a * sign >= 300 && b * sign <= 100 && loss >= 250 &&
    tacticalLine(move.before, before.pv, before.bestMove)
}
function forcingReply(move, after) {
  if (!after.bestMove) return null
  try {
    const game = new Chess(move.after)
    const uci = after.bestMove
    const reply = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' })
    if (reply.captured) {
      const piece = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[reply.captured]
      return `Stockfish’s reply ${reply.san} captures a ${piece}${reply.san.includes('+') ? ' and gives check' : ''}.`
    }
    if (/[+#]/.test(reply.san)) return `Stockfish’s reply ${reply.san} gives check.`
    return null
  } catch { return null }
}
export function classifyMove(move, before, after) {
  const loss = moverLoss(before?.score, after?.score, move.mover)
  if (loss === null) return null
  const best = before.bestMove === move.uci
  const sign = move.mover === 'w' ? 1 : -1
  const second = before.alternatives?.find(line => line.depth === before.depth)
  const gap = second ? (scoreCp(before.score) - scoreCp(second.score)) * sign : 0
  const missedMate = favorableMate(before.score, move.mover) && !favorableMate(after.score, move.mover) && !best && verifiedMateLine(move, before)
  let type
  if (move.legalCount === 1) type = 'forced'
  else if (move.bookName && loss < 60) type = 'book'
  else if (best && sacrificeEvidence(move, before) && loss <= 20) type = 'brilliant'
  else if (best && gap >= 180 && before.score.type === 'cp' && second?.score.type === 'cp' &&
    (move.capture || move.check) && !move.recapture && !move.inCheck && !move.san?.endsWith('#') &&
    loss <= 20 && tacticalLine(move.before, before.pv, before.bestMove)) type = 'great'
  else if (best) type = 'best'
  else if ((missedMate && loss >= 120) || forcingOpportunity(move, before, after, loss)) type = 'miss'
  else if (loss >= 250) type = 'blunder'
  else if (loss >= 120) type = 'mistake'
  else if (loss >= 60) type = 'inaccuracy'
  else if (loss <= 20) type = 'excellent'
  else type = 'good'
  const piece = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }[move.piece] || 'Piece'
  const action = move.castle ? 'Castles' : move.capture ? `${piece} captures on ${move.to}` : `${piece} moves to ${move.to}`
  const played = action + (move.check ? ' and gives check.' : '.')
  const explanation = type === 'forced' ? 'Only one legal move was available.'
    : type === 'book' ? move.bookName === 'shared' ? 'Matches a shared prefix in the curated opening book.' : `Matches the curated ${move.bookName} opening line.`
      : type === 'brilliant' ? 'The engine prefers this move and its principal variation shows a net material sacrifice.'
        : type === 'great' ? 'The engine strongly prefers this tactical move over its second choice.'
          : type === 'miss' ? (missedMate ? 'The engine saw a forced mate before the move and no longer reports one afterward.' : 'The engine preferred a forcing move in a clearly winning position. The played move lost most of that advantage.')
            : best ? 'The played move matches the engine’s first choice.'
              : loss >= 60 ? `The evaluation fell by about ${Math.round(loss)} centipawns from the mover’s perspective.`
                : 'The move keeps the evaluation close to the engine’s first choice.'
  return { type, loss, accuracy: moveAccuracy(best || type === 'forced' ? 0 : loss), played, explanation,
    reply: loss >= 60 && !best && type !== 'forced' ? forcingReply(move, after) : null }
}
