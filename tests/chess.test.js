import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { createGame, exportGamePgn, gameStatus, isMatingMove, tryMove } from '../src/services/chess/rules'
import { parsePgn, replay, START_FEN } from '../src/services/chess/history'
import { puzzles, dailyPuzzle } from '../src/data/puzzles'
import { courses, lessonCount } from '../src/data/courses'

describe('chess rules', () => {
  it('accepts legal moves and rejects illegal moves without changing the position', () => {
    const game = createGame()
    expect(tryMove(game, 'e2', 'e5')).toBeNull()
    expect(game.fen()).toBe(START_FEN)
    expect(tryMove(game, 'e2', 'e4').san).toBe('e4')
    expect(gameStatus(game)).toBe('Black to move')
  })
  it('replays and imports PGN with move navigation', () => {
    const parsed = parsePgn('1. e4 e5 2. Nf3 Nc6')
    expect(parsed.moves).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])
    expect(replay(parsed.initialFen, parsed.moves, 2).history()).toEqual(['e4', 'e5'])
    expect(() => parsePgn('1. e4 e9')).toThrow()
  })
  it('recognizes checkmate', () => {
    const game = new Chess()
    game.loadPgn('1. f3 e5 2. g4 Qh4#')
    expect(gameStatus(game)).toContain('Black wins')
  })
})
describe('learning data', () => {
  it('contains valid puzzles with at least one mating move', () => {
    for (const puzzle of puzzles) {
      const game = createGame(puzzle.fen)
      const mating = game.moves({ verbose: true }).some(m => isMatingMove(puzzle.fen, m.from, m.to, m.promotion))
      expect(mating, puzzle.id).toBe(true)
    }
  })
  it('rotates daily and has unique course identifiers', () => {
    expect(dailyPuzzle(new Date(2026, 0, 1)).id).not.toBe(dailyPuzzle(new Date(2026, 0, 2)).id)
    expect(new Set(courses.map(c => c.id)).size).toBe(courses.length)
    expect(lessonCount).toBe(12)
  })
})

describe('PGN validation', () => {
  it('rejects empty and header-only imports', () => {
    expect(() => parsePgn('   ')).toThrow()
    expect(() => parsePgn('[Event "Example"]')).toThrow()
    expect(() => parsePgn('*')).toThrow()
  })
})

describe('finished game export', () => {
  it('records checkmate and resignation results in PGN', () => {
    const game = new Chess()
    game.loadPgn('1. f3 e5 2. g4 Qh4#')
    const imported = new Chess()
    imported.loadPgn(exportGamePgn(game))
    expect(imported.getHeaders().Result).toBe('0-1')
    const resigned = new Chess()
    resigned.move('e4')
    imported.loadPgn(exportGamePgn(resigned, '1-0'))
    expect(imported.getHeaders().Result).toBe('1-0')
    expect(resigned.getHeaders().Result).not.toBe('1-0')
  })
})
