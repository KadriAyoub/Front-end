import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { toWhiteScore, moverLoss, whiteShare, formatReviewScore, terminalScore, moveAccuracy } from '../src/services/review/evaluation'
import { classifyMove } from '../src/services/review/classification'
import { adjacentMoment, graphPoints, parseReviewGame, reviewKey, summarizeReview } from '../src/services/review/model'
import fixtures from './fixtures/review-games.json'
import { bookName } from '../src/services/review/openingBook'
import { checkRetry, continuationPosition } from '../src/services/review/learning'

const cp = value => ({ type: 'cp', value })
const record = pgn => ({ id: 'test-game', pgn, date: '2026-01-01', status: 'White resigned · Black wins' })
const model = parseReviewGame(record('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 0-1'))
const move = { ...model.moves[0], bookName: null, legalCount: 20 }
const analysis = (score, bestMove = 'd2d4', pv = ['d2d4']) => ({ score, bestMove, pv, depth: 10 })

describe('review evaluation', () => {
  it('normalizes UCI scores and mate winners to White', () => {
    expect(toWhiteScore(cp(35), 'b')).toEqual(cp(-35))
    expect(toWhiteScore({ type: 'mate', value: -3 }, 'b')).toEqual({ type: 'mate', value: 3, winner: 'w' })
    expect(toWhiteScore({ type: 'mate', value: 0 }, 'w').winner).toBe('b')
    expect(formatReviewScore({ type: 'mate', value: 0, winner: 'b' })).toBe('−M0')
  })
  it('measures loss from the mover’s perspective and bounds graph scale', () => {
    expect(moverLoss(cp(50), cp(-80), 'w')).toBe(130)
    expect(moverLoss(cp(-50), cp(80), 'b')).toBe(130)
    expect(moverLoss(cp(-50), cp(-80), 'w')).toBe(30)
    expect(moverLoss(cp(0), cp(100), 'w')).toBe(0)
    expect(moverLoss(null, cp(0), 'w')).toBeNull()
    expect(whiteShare(cp(0))).toBe(0.5)
    expect(whiteShare(cp(-100))).toBeLessThan(0.5)
    expect(whiteShare(cp(100000))).toBeLessThanOrEqual(0.98)
    expect(whiteShare({ type: 'mate', value: 0, winner: 'b' })).toBe(0.02)
    expect(moveAccuracy(0)).toBe(100)
    expect(moveAccuracy(250)).toBeLessThan(moveAccuracy(60))
  })
  it('handles checkmate, stalemate and repetition', () => {
    const mate = new Chess()
    for (const san of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(san)
    expect(terminalScore(mate)).toEqual({ type: 'mate', value: 0, winner: 'b' })
    expect(terminalScore(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual(cp(0))
    const repetition = new Chess()
    for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) repetition.move(san)
    expect(terminalScore(repetition)).toEqual(cp(0))
  })
})

describe('classification', () => {
  it.each([[0, 'excellent'], [21, 'good'], [59, 'good'], [60, 'inaccuracy'], [119, 'inaccuracy'], [120, 'mistake'], [249, 'mistake'], [250, 'blunder']])(
    'classifies %i centipawns of loss', (loss, type) => {
      expect(classifyMove(move, analysis(cp(0)), analysis(cp(-loss))).type).toBe(type)
    })
  it('recognizes forced, book, best, great and missed mate conservatively', () => {
    const before = analysis(cp(40), move.uci, [move.uci])
    expect(classifyMove({ ...move, legalCount: 1 }, before, analysis(cp(40))).type).toBe('forced')
    expect(classifyMove({ ...move, bookName: 'Ruy López' }, before, analysis(cp(40))).type).toBe('book')
    expect(classifyMove(move, before, analysis(cp(40))).type).toBe('best')
    expect(classifyMove({ ...move, check: true }, { ...before, alternatives: [analysis(cp(-160))] }, analysis(cp(40))).type).toBe('best')
    const tactical = parseReviewGame(fixtures.find(f => f.id === 'stalemate')).moves[108]
    const tacticalBest = { ...analysis(cp(506), 'g6f7', ['g6f7', 'd5c6', 'h3e6']), alternatives: [analysis(cp(300))] }
    const candidate = { ...tactical, uci: 'g6f7', san: 'Bf7+', check: true }
    expect(classifyMove(candidate, tacticalBest, analysis(cp(506))).type).toBe('great')
    expect(classifyMove({ ...candidate, recapture: true }, tacticalBest, analysis(cp(506))).type).toBe('best')
    expect(classifyMove(tactical, tacticalBest, analysis(cp(81))).type).toBe('miss')
    const mate = parseReviewGame(record('[SetUp "1"]\n[FEN "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"]\n\n1. Qe7 *')).moves[0]
    expect(classifyMove(mate, analysis({ type: 'mate', value: 1, winner: 'w' }, 'f7f8', ['f7f8']), analysis(cp(100))).type).toBe('miss')
    expect(classifyMove(move, {}, {})).toBeNull()
  })
  it('requires a legal material sacrifice in the engine line for Brilliant', () => {
    const sacrifice = parseReviewGame(record('[SetUp "1"]\n[FEN "7k/6p1/8/8/4N3/8/8/K7 w - - 0 1"]\n\n1. Nf6 *')).moves[0]
    const before = analysis(cp(100), 'e4f6', ['e4f6', 'g7f6', 'a1a2'])
    expect(classifyMove(sacrifice, before, analysis(cp(100))).type).toBe('brilliant')
    expect(classifyMove(sacrifice, { ...before, pv: ['e4f6'] }, analysis(cp(100))).type).toBe('best')
  })
  it('uses actual opening prefixes only', () => {
    const initial = new Chess().fen()
    expect(bookName(initial, ['e2e4', 'c7c5'])).toBe('Sicilian Defense')
    expect(bookName(initial, ['e2e4', 'a7a5'])).toBeNull()
  })
})

describe('review model and learning', () => {
  it('replays PGN with SAN, UCI, positions, result and phases', () => {
    expect(model.moves).toHaveLength(6)
    expect(model.positions).toHaveLength(7)
    expect(model.moves[0]).toMatchObject({ san: 'e4', uci: 'e2e4', mover: 'w', number: 1, phase: 'opening' })
    expect(model.moves[0].after).toBe(model.moves[1].before)
    expect(model.incomplete).toBe(false)
    expect(parseReviewGame({ id: 'x', pgn: '1. e4 e5 *' }).incomplete).toBe(true)
    expect(() => parseReviewGame(record('1. e4 Ke9'))).toThrow(/invalid PGN/)
    expect(() => parseReviewGame(record(''))).toThrow(/no PGN/)
  })
  it('analyzes a continued historical game even after a claimable repetition', () => {
    const repetition = parseReviewGame(fixtures.find(f => f.id === 'repetition'))
    expect(repetition.terminal[95]).toBeNull()
    expect(repetition.terminal[96]).toEqual(cp(0))
    expect(repetition.moves[95]).toBeTruthy()
  })
  it('preserves custom starting positions and terminal scores', () => {
    const mate = parseReviewGame(record('1. f3 e5 2. g4 Qh4# 0-1'))
    expect(mate.terminal.at(-1)).toEqual({ type: 'mate', value: 0, winner: 'b' })
    const custom = parseReviewGame(record('[SetUp "1"]\n[FEN "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1"]\n\n1. Qf8# 1-0'))
    expect(custom.initialFen).toContain('5Q2')
    expect(custom.moves[0].bookName).toBeNull()
  })
  it('summarizes each side and phase and creates navigable graph points', () => {
    const positions = model.positions.map(() => analysis(cp(20), 'e2e4'))
    const summary = summarizeReview(model, positions)
    expect(summary.stats.w.count).toBe(3)
    expect(summary.stats.b.count).toBe(3)
    expect(summary.phases.opening.w.count).toBe(3)
    expect(summary.phases.endgame.w.accuracy).toBeNull()
    const points = graphPoints(positions, summary.moves, whiteShare)
    expect(points).toHaveLength(7)
    expect(points[0]).toMatchObject({ index: 0, type: null })
    expect(points[1].type).toBe(summary.moves[0].type)
    expect(() => summarizeReview(model, positions.slice(1))).toThrow(/incomplete/)
  })
  it('navigates strictly to adjacent key moments', () => {
    expect(adjacentMoment([2, 5, 9], 5, -1)).toBe(2)
    expect(adjacentMoment([2, 5, 9], 5, 1)).toBe(9)
    expect(adjacentMoment([2], 2, 1)).toBeNull()
    expect(adjacentMoment([], 0, -1)).toBeNull()
    expect(reviewKey('a', 8)).not.toBe(reviewKey('a', 10))
  })
  it('checks legal retries against the engine move and replays continuations', () => {
    expect(checkRetry(move, 'e2e4', 'e2', 'e4')).toMatchObject({ legal: true, correct: true, san: 'e4' })
    expect(checkRetry(move, 'e2e4', 'd2', 'd4')).toMatchObject({ legal: true, correct: false })
    expect(checkRetry(move, 'e2e4', 'e2', 'e5')).toMatchObject({ legal: false, correct: false })
    const variation = continuationPosition(move.before, ['e2e4', 'e7e5', 'a1a8'], 3)
    expect(variation.san).toEqual(['e4', 'e5'])
  })
})
