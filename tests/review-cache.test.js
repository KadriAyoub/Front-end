import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { Chess } from 'chess.js'
import { describe, expect, it, vi } from 'vitest'
import { analyzeGame, loadReview } from '../src/services/review/cache'
import { parseReviewGame } from '../src/services/review/model'
import { loadWorkspace } from '../src/services/storage/store'

const model = parseReviewGame({ id: 'cache-game', pgn: '1. e4 e5 2. Nf3 Nc6 1-0', status: 'White wins' })
function fakeEngine(fen, depth) {
  const game = new Chess(fen)
  const bestMove = game.moves({ verbose: true })[0].lan
  return Promise.resolve({ depth, bestMove, pv: [bestMove], score: { type: 'cp', value: 20 }, alternatives: [] })
}
describe('review persistence', () => {
  it('migrates legacy game IDs in the existing workspace', async () => {
    const old = await openDB('chess-academy', 1, { upgrade(db) { db.createObjectStore('workspace') } })
    await old.put('workspace', { games: [{ pgn: '1. e4 1-0', status: 'White wins' }] }, 'personal')
    old.close()
    const first = await loadWorkspace()
    expect(first.games[0].id).toBeTruthy()
    expect((await loadWorkspace()).games[0].id).toBe(first.games[0].id)
  })
  it('checkpoints cancellation, resumes, and reuses complete results', async () => {
    const controller = new AbortController()
    const engine = vi.fn(fakeEngine)
    await expect(analyzeGame(model, 10, { signal: controller.signal, analyze: engine,
      onProgress: count => { if (count === 2) controller.abort() } })).rejects.toMatchObject({ name: 'AbortError' })
    const partial = await loadReview(model.gameId, 10)
    expect(partial.status).toBe('partial')
    expect(partial.positions).toHaveLength(2)
    const complete = await analyzeGame(model, 10, { analyze: engine })
    expect(complete.status).toBe('complete')
    expect(complete.positions).toHaveLength(5)
    expect(complete.moves).toHaveLength(4)
    expect(engine).toHaveBeenCalledTimes(5)
    engine.mockClear()
    expect((await analyzeGame(model, 10, { analyze: engine })).status).toBe('complete')
    expect(engine).not.toHaveBeenCalled()
    expect(await loadReview(model.gameId, 12)).toBeUndefined()
  })
  it('does not mark failed or incomplete engine output as complete', async () => {
    const bad = { ...model, gameId: 'bad-game' }
    await expect(analyzeGame(bad, 10, { analyze: async () => ({ score: { type: 'cp', value: 0 } }) })).rejects.toThrow(/incomplete/)
    expect(await loadReview(bad.gameId, 10)).toBeUndefined()
  })
})
