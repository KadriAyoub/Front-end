import { Chess } from 'chess.js'
import { bookName } from './openingBook.js'
import { terminalScore } from './evaluation.js'
import { classifyMove, classifications } from './classification.js'
import { parsePgnGames } from '../pgn/parse.js'

export const REVIEW_VERSION = 4
export const ENGINE_VERSION = 'stockfish-19-lite-single'
export const DEFAULT_DEPTH = 10
export const DEPTHS = [8, 10, 12, 15]
export function reviewKey(gameId, depth) {
  return `${gameId}:${ENGINE_VERSION}:d${depth}:v${REVIEW_VERSION}:mpv2`
}
function phase(game, number) {
  const pieces = game.board().flat().filter(Boolean)
  const material = pieces.reduce((n, p) => n + ({ n: 3, b: 3, r: 5, q: 9 }[p.type] || 0), 0)
  const queens = pieces.filter(p => p.type === 'q').length
  if (material <= 12 || (queens === 0 && material <= 20)) return 'endgame'
  return number <= 10 ? 'opening' : 'middlegame'
}
export function parseReviewGame(record) {
  if (!record?.pgn?.trim()) throw new Error('This game has no PGN to review.')
  let parsed
  try {
    const games = parsePgnGames(record.pgn)
    if (games.length !== 1) throw new Error('Expected one game.')
    parsed = games[0]
  } catch (error) { throw new Error(`This game contains an invalid PGN. ${error.message}`) }
  const history = parsed.history
  const headers = parsed.headers
  const initialFen = history[0].before
  const replay = new Chess(initialFen)
  const positions = [initialFen], moves = [], terminal = [null]
  const path = []
  for (const item of history) {
    const number = Number(replay.fen().split(' ')[5])
    const legalCount = replay.moves().length
    const inCheck = replay.isCheck()
    const recapture = Boolean(item.captured && moves.at(-1)?.to === item.to)
    const gamePhase = phase(replay, number)
    path.push(item.lan)
    const move = {
      san: item.san, uci: item.lan, from: item.from, to: item.to, mover: item.color, piece: item.piece,
      before: item.before, after: item.after, number, legalCount, inCheck, recapture, phase: gamePhase,
      capture: Boolean(item.captured), check: /[+#]/.test(item.san),
      castle: item.san.startsWith('O-O'), bookName: bookName(initialFen, path),
    }
    moves.push(move)
    replay.move(item.san)
    positions.push(replay.fen())
    // Repetition and fifty-move draws can be claimed before the recorded finish.
    // A continued PGN still needs engine analysis for those intermediate positions.
    terminal.push(moves.length === history.length ? terminalScore(replay) : null)
  }
  const result = parsed.result
  return {
    gameId: record.id, pgn: record.pgn, status: record.status, date: record.date,
    headers, result, initialFen, moves, positions, terminal,
    incomplete: record.completion === 'incomplete' || (!record.completion && !parsed.complete && !replay.isGameOver() && !/resign|draw|wins/i.test(record.status || '')),
  }
}
export function summarizeReview(model, positions) {
  if (positions.length !== model.positions.length || positions.some(p => !p?.score)) throw new Error('Analysis is incomplete.')
  const moves = model.moves.map((move, i) => {
    const classification = classifyMove(move, positions[i], positions[i + 1])
    if (!classification) throw new Error('A move has no evaluation.')
    return { ...move, ...classification, beforeScore: positions[i].score, afterScore: positions[i + 1].score,
      bestMove: positions[i].bestMove, pv: positions[i].pv || [] }
  })
  const empty = () => ({ count: 0, accuracy: null, counts: Object.fromEntries(Object.keys(classifications).map(k => [k, 0])) })
  function stats(subset) {
    const result = { w: empty(), b: empty() }
    for (const move of subset) {
      const side = result[move.mover]
      side.count++
      side.counts[move.type]++
      side.accuracy = (side.accuracy || 0) + move.accuracy
    }
    for (const side of Object.values(result)) if (side.count) side.accuracy = Math.round(side.accuracy / side.count)
    return result
  }
  const keyMoments = moves.flatMap((m, i) => ['brilliant', 'great', 'miss', 'mistake', 'blunder'].includes(m.type) || m.loss >= 120 ? [i + 1] : [])
  return {
    moves, keyMoments,
    stats: stats(moves),
    phases: Object.fromEntries(['opening', 'middlegame', 'endgame'].map(p => [p, stats(moves.filter(m => m.phase === p))])),
  }
}
export function adjacentMoment(moments, cursor, direction) {
  return direction > 0 ? moments.find(n => n > cursor) ?? null : [...moments].reverse().find(n => n < cursor) ?? null
}
export function graphPoints(positions, moves, scale) {
  return positions.map((p, i) => ({ index: i, share: scale(p?.score), type: i ? moves[i - 1]?.type : null }))
}
