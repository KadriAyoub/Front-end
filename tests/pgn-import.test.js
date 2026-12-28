import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { parsePgnGames, PgnImportError } from '../src/services/pgn/parse'
import { createGameRecord } from '../src/services/storage/gameRecords'
import { updateWorkspace, loadWorkspace } from '../src/services/storage/store'
import { parseReviewGame } from '../src/services/review/model'
import { analyzeGame, loadReview } from '../src/services/review/cache'
import fixtures from './fixtures/review-games.json'

const sample = readFileSync(new URL('./fixtures/chesscom-style.pgn', import.meta.url), 'utf8')
describe('local PGN ingestion', () => {
  it('preserves Chess.com-style metadata, comments and variations while replaying the main line', () => {
    const [game] = parsePgnGames(sample)
    expect(game.metadata).toMatchObject({ white: 'ExampleWhite', black: 'ExampleBlack',
      whiteRating: 1520, blackRating: 1498, date: '2025.03.12', event: 'Live Chess',
      opening: 'B90', result: '1-0', plies: 20 })
    expect(game.complete).toBe(true)
    expect(game.pgn).toContain('[%clk 0:09:58.2]')
    expect(game.pgn).toContain('(2. Nc3 d6)')
    expect(game.history[8].san).toBe('Nc3')
    expect(parseReviewGame(createGameRecord({ pgn: sample, source: 'import' })).moves).toHaveLength(20)
  })
  it('handles multiple games, mate, draws, annotations and unfinished games', () => {
    const text = sample + '\n[Event "Mate"]\n[Result "0-1"]\n\n1.f3 e5 2.g4 Qh4# 0-1\n\n' +
      '[Event "Draw"]\n[Result "1/2-1/2"]\n\n1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8 1/2-1/2\n\n1. e4 e5 *'
    const games = parsePgnGames(text)
    expect(games.map(g => g.complete)).toEqual([true, true, true, false])
    expect(games[1].history.at(-1).san).toBe('Qh4#')
    expect(games[2].result).toBe('1/2-1/2')
    expect(createGameRecord({ pgn: games[3].pgn, source: 'import' }).completion).toBe('incomplete')
    expect(parseReviewGame(createGameRecord({ pgn: games[3].pgn, source: 'import' })).incomplete).toBe(true)
  })
  it('replays castling, en passant and promotions from a long historical game', () => {
    const game = parsePgnGames(fixtures.find(f => f.id === 'medium-special').pgn)[0]
    expect(game.history).toHaveLength(75)
    expect(game.history.some(m => m.flags.includes('e'))).toBe(true)
    expect(game.history.some(m => m.promotion)).toBe(true)
    expect(game.history.some(m => m.flags.includes('k') || m.flags.includes('q'))).toBe(true)
    expect(parseReviewGame({ id: 'long', pgn: game.pgn }).positions).toHaveLength(76)
  })
  it('reports the exact location of illegal moves and rejects malformed or contradictory PGN', () => {
    try { parsePgnGames('[Event "Test"]\n\n1. e4 e5\n2. Ke9 1-0'); throw Error('Expected failure') }
    catch (e) { expect(e).toBeInstanceOf(PgnImportError); expect(e.message).toMatch(/Ke9.*line 4, column 4/) }
    for (const pgn of ['[Event "X"]', '1. e4 {unfinished', '1. e4 (1. d4', '1. e4 e5 2. Nf3 garbage',
      '[Result "1-0"]\n\n1. e4 0-1', '1. f3 e5 2. g4 Qh4# 1-0', '7. e4 e5 1-0',
      '[SetUp "1"]\n[FEN "7k/8/5QK1/8/8/8/8/8 w - - 0 1"]\n\n1. Qf7 1-0']) {
      expect(() => parsePgnGames(pgn)).toThrow()
    }
  })
  it('accepts a custom starting position and preserves header escapes', () => {
    const [game] = parsePgnGames('[Event "A \\"quoted\\" event"]\n[SetUp "1"]\n[FEN "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"]\n[Result "1-0"]\n\n1. Qf8# 1-0')
    expect(game.headers.Event).toBe('A "quoted" event')
    expect(game.history[0].san).toBe('Qf8#')
  })
  it('persists imported games and runs the same review cache pipeline', async () => {
    const record = createGameRecord({ pgn: sample, source: 'import', filename: 'game.pgn' }, { id: 'import-test' })
    await updateWorkspace(w => ({ ...w, games: [...w.games, record] }))
    expect((await loadWorkspace()).games.find(g => g.id === record.id)).toMatchObject({ source: 'import', pgn: sample.trim(), metadata: { whiteRating: 1520 } })
    const engine = vi.fn(async (fen, depth) => {
      const bestMove = new Chess(fen).moves({ verbose: true })[0].lan
      return { depth, bestMove, pv: [bestMove], score: { type: 'cp', value: 0 }, alternatives: [] }
    })
    const model = parseReviewGame(record)
    const review = await analyzeGame(model, 8, { analyze: engine })
    expect(review.status).toBe('complete')
    expect(review.moves).toHaveLength(20)
    expect(review.positions).toHaveLength(21)
    expect(engine).toHaveBeenCalledTimes(21)
    expect((await loadReview(record.id, 8)).moves[0]).toMatchObject({ san: 'e4' })
    engine.mockClear()
    await analyzeGame(model, 8, { analyze: engine })
    expect(engine).not.toHaveBeenCalled()
  })
})
