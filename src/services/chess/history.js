import { Chess } from 'chess.js'
export const START_FEN = new Chess().fen()

export function replay(initialFen, moves, cursor = moves.length) {
  const game = new Chess(initialFen)
  for (const move of moves.slice(0, cursor)) game.move(move)
  return game
}
export function parsePgn(pgn) {
  if (typeof pgn !== 'string' || !pgn.trim()) throw new Error('PGN is empty.')
  if (pgn.length > 100000) throw new Error('PGN is too long.')
  const game = new Chess()
  game.loadPgn(pgn)
  const moves = game.history({ verbose: true })
  if (!moves.length) throw new Error('PGN contains no moves.')
  if (moves.length > 2000) throw new Error('PGN has too many moves.')
  return { initialFen: moves[0]?.before || game.fen(), moves: moves.map(m => m.san), cursor: moves.length }
}
