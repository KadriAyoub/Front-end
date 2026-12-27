import { Chess } from 'chess.js'

export async function teacherStatus() {
  const response = await fetch('/api/teacher/status')
  if (!response.ok) throw new Error('Teacher server is offline.')
  return response.json()
}
export async function askTeacher(fen, question, messages, signal) {
  const response = await fetch('/api/teacher/chat', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, question, messages }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Teacher request failed.')
  return data.answer
}
const concepts = [
  [/\bfork\b/i, 'A fork attacks two or more targets at once. Knights are particularly good at forks. Look for a check that also attacks another valuable piece.'],
  [/\bpin\b/i, 'A pin restricts a piece because moving it would expose something more valuable. If the target behind it is the king, moving the pinned piece is illegal.'],
  [/\bskewer\b/i, 'A skewer attacks a valuable piece along a rank, file, or diagonal. When it moves, a piece behind it may become available to capture.'],
  [/\bcastl/i, 'Castling moves the king two squares toward a rook and places the rook beside it. The king cannot castle out of, through, or into check, and neither piece may have moved.'],
  [/\bopening\b|\bdevelop/i, 'In the opening, fight for the center, develop your knights and bishops, and make your king safe. Try to give each move a useful purpose.'],
  [/\bcheckmate\b|\bmate\b/i, 'Checkmate means the king is in check and the defending side has no legal escape. Look for ways to block the attack, capture the attacker, or move the king.'],
  [/\bendgame\b/i, 'In an endgame, the king often becomes an active piece. Look for passed pawns and consider how your king can support them.'],
]
function explainLegalMove(move) {
  const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    return `${move.san} castles the king and brings a rook toward the center. Stockfish can help compare it with other legal choices.`
  }
  const details = [`${move.san} moves the ${names[move.piece]} from ${move.from} to ${move.to}.`]
  if (move.captured) details.push(`It captures a ${names[move.captured]}.`)
  if (move.san.endsWith('#')) details.push('It delivers checkmate.')
  else if (move.san.endsWith('+')) details.push('It gives check.')
  if (['e4', 'd4', 'e5', 'd5'].includes(move.to)) details.push('It occupies a central square.')
  details.push('Use Analysis to compare its evaluation with other moves.')
  return details.join(' ')
}
export function localTeacher(fen, question) {
  const game = new Chess(fen)
  if (game.isCheckmate()) return 'This position is checkmate. The side to move has no legal way to escape check.'
  if (game.isGameOver()) return 'This position is drawn. Try a different position in Analysis to explore further.'
  const side = game.turn() === 'w' ? 'White' : 'Black'
  if (/hint|help/i.test(question)) return `${side} is to move. Start by looking for checks, captures, and threats. Which candidate creates the most urgent problem?`
  const tokens = question.split(/\s+/).map(word => word.replace(/[.,?!;:]+$/g, ''))
  const namedMove = game.moves({ verbose: true }).find(move =>
    tokens.includes(move.san) || tokens.includes(move.from + move.to))
  if (namedMove) return explainLegalMove(namedMove)
  const concept = concepts.find(([pattern]) => pattern.test(question))
  if (concept) return concept[1]
  if (/legal|move/i.test(question)) return `${side} has ${game.moves().length} legal moves. Some candidates are ${game.moves().slice(0, 6).join(', ')}. Use Analysis to evaluate each choice with Stockfish.`
  return `It is ${side} to move${game.isCheck() ? ' and the king is in check' : ''}. Look at king safety, loose pieces, and the center. For a specific engine-backed explanation, configure the optional AI teacher server.`
}
