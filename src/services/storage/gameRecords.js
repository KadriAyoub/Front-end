import { parsePgnGames, resultLabel } from '../pgn/parse.js'

// Practice games and imports share the same persistent record shape.
export function createGameRecord(game, { id = crypto.randomUUID(), date = new Date().toISOString() } = {}) {
  const parsed = parsePgnGames(game.pgn)
  if (parsed.length !== 1) throw new Error('A saved game must contain exactly one PGN game.')
  const item = parsed[0]
  return {
    id, date, pgn: item.pgn, source: game.source === 'import' ? 'import' : 'practice',
    ...(game.filename ? { filename: game.filename } : {}),
    status: item.complete ? (game.status || resultLabel(item.result, true)) : resultLabel(item.result, false),
    completion: item.complete ? 'complete' : 'incomplete',
    headers: item.headers, metadata: item.metadata,
  }
}
export function gameDisplayName(game) {
  return game.source === 'import' && game.metadata ? `${game.metadata.white} vs ${game.metadata.black}` : game.status || 'Practice game'
}
