import { afterEach, describe, expect, it, vi } from 'vitest'
import { Chess } from 'chess.js'
import { analyzePosition, createAnalysisSession } from '../src/services/engine/stockfish'

class TestWorker {
  postMessage(command) {
    const send = data => queueMicrotask(() => this.onmessage?.({ data }))
    if (command === 'uci') send('uciok')
    if (command === 'isready') send('readyok')
    if (command.startsWith('go depth')) {
      send('info depth 10 multipv 1 score cp 35 pv e7e5 g1f3')
      send('info depth 10 multipv 2 score cp 12 pv c7c5 g1f3')
      send('bestmove e7e5')
    }
  }
  terminate() { this.terminated = true }
}
afterEach(() => vi.unstubAllGlobals())
describe('shared Stockfish worker service', () => {
  it('normalizes both principal and alternate lines for Black to move', async () => {
    vi.stubGlobal('Worker', TestWorker)
    const game = new Chess()
    game.move('e4')
    const result = await analyzePosition(game.fen(), 10, { multiPv: 2 })
    expect(result.score).toEqual({ type: 'cp', value: -35 })
    expect(result.bestMove).toBe('e7e5')
    expect(result.alternatives[0].score.value).toBe(-12)
  })
  it('reuses one worker for sequential searches and closes it once', async () => {
    const instances = []
    class TrackedWorker extends TestWorker {
      constructor() { super(); instances.push(this) }
    }
    vi.stubGlobal('Worker', TrackedWorker)
    const session = createAnalysisSession()
    const game = new Chess()
    game.move('e4')
    await analyzePosition(game.fen(), 10, { session })
    await analyzePosition(game.fen(), 10, { session })
    expect(instances).toHaveLength(1)
    expect(instances[0].terminated).toBeUndefined()
    session.close()
    expect(instances[0].terminated).toBe(true)
    await expect(analyzePosition(game.fen(), 10, { session })).rejects.toThrow(/unavailable/)
  })
  it('discards the shared worker on cancellation', async () => {
    const instances = []
    class SilentWorker extends TestWorker {
      constructor() { super(); instances.push(this) }
      postMessage() {}
    }
    vi.stubGlobal('Worker', SilentWorker)
    const session = createAnalysisSession()
    const controller = new AbortController()
    const request = analyzePosition(new Chess().fen(), 10, { session, signal: controller.signal })
    controller.abort()
    await expect(request).rejects.toMatchObject({ name: 'AbortError' })
    expect(instances[0].terminated).toBe(true)
    session.close()
  })
  it('rejects an already cancelled request', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(analyzePosition(new Chess().fen(), 10, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })
})
