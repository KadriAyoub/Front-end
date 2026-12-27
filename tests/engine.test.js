import { describe, expect, it } from 'vitest'
import { Chess } from 'chess.js'
import { describeScore, parseInfo, variationToSan } from '../src/services/engine/stockfish'
import { verifiedAnalysis } from '../server/engine'

describe('engine protocol', () => {
  it('parses exact scores and variations', () => {
    expect(parseInfo('info depth 12 seldepth 18 score cp 34 nodes 10 pv e2e4 e7e5')).toEqual({
      depth: 12, score: { type: 'cp', value: 34 }, pv: ['e2e4', 'e7e5'],
    })
    expect(parseInfo('info depth 12 score cp 34 lowerbound pv e2e4')).toBeNull()
    expect(describeScore({ type: 'mate', value: -3 })).toBe('M-3')
    expect(describeScore({ type: 'cp', value: 34 })).toBe('+0.34')
  })
  it('converts only legal UCI moves to SAN', () => {
    expect(variationToSan(new Chess().fen(), ['e2e4', 'e7e5', 'a1a8'])).toEqual(['e4', 'e5'])
  })
  it('runs the server-side Stockfish verifier', async () => {
    const fen = new Chess().fen()
    const result = await verifiedAnalysis(fen)
    expect(new Chess(fen).moves()).toContain(result.bestMove)
    expect(result.evaluation).toBeTruthy()
    expect(result.variation.length).toBeGreaterThan(0)
  }, 20000)
})
