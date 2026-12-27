import { Chess } from 'chess.js'

export function createGame(fen) {
  return fen ? new Chess(fen) : new Chess()
}
export function tryMove(game, from, to, promotion = 'q') {
  try { return game.move({ from, to, promotion }) } catch { return null }
}
export function isMatingMove(fen, from, to, promotion = 'q') {
  const game = createGame(fen)
  const move = tryMove(game, from, to, promotion)
  return Boolean(move && game.isCheckmate())
}
export function gameStatus(game) {
  if (game.isCheckmate()) return `Checkmate · ${game.turn() === 'w' ? 'Black' : 'White'} wins`
  if (game.isStalemate()) return 'Draw · Stalemate'
  if (game.isInsufficientMaterial()) return 'Draw · Insufficient material'
  if (game.isThreefoldRepetition()) return 'Draw · Threefold repetition'
  if (game.isDraw()) return 'Draw'
  return `${game.turn() === 'w' ? 'White' : 'Black'} to move${game.isCheck() ? ' · Check' : ''}`
}

export function gameResult(game) {
  if (game.isCheckmate()) return game.turn() === 'w' ? '0-1' : '1-0'
  if (game.isDraw()) return '1/2-1/2'
  return '*'
}
export function exportGamePgn(game, result = gameResult(game)) {
  const copy = new Chess()
  copy.loadPgn(game.pgn())
  copy.setHeader('Result', result)
  return copy.pgn()
}
