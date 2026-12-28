import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'
import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { createGameRecord } from '../src/services/storage/gameRecords'
import { parseReviewGame } from '../src/services/review/model'
import { analyzeGame, loadReview } from '../src/services/review/cache'
import fixtures from './fixtures/review-games.json'

const require = createRequire(import.meta.url)
const enginePath = require.resolve('stockfish/bin/stockfish-19-lite-single.js')
const sample = readFileSync(new URL('./fixtures/chesscom-style.pgn', import.meta.url), 'utf8')

// Exercise the production UCI client with the installed, real Stockfish WASM
// engine. Only the browser Worker transport is replaced by a Node subprocess.
class NodeUciWorker {
  static active = 0
  constructor() {
    this.child = spawn(process.execPath, [enginePath], { stdio: ['pipe', 'pipe', 'pipe'] })
    NodeUciWorker.active++
    this.lines = createInterface({ input: this.child.stdout })
    this.lines.on('line', data => this.onmessage?.({ data }))
    this.child.on('error', error => this.onerror?.(error))
    this.child.stdin.on('error', () => {})
    this.child.stderr.resume()
    this.closed = false
  }
  postMessage(command) { this.child.stdin.write(command + '\n') }
  terminate() {
    if (this.closed) return
    this.closed = true
    NodeUciWorker.active--
    this.lines.close()
    this.child.kill()
  }
}
afterEach(() => vi.unstubAllGlobals())

describe.skipIf(process.env.RUN_STOCKFISH_TESTS !== '1')('import review with actual Stockfish', () => {
  it('analyzes, pauses, resumes and reloads a rated annotated game', async () => {
    vi.stubGlobal('Worker', NodeUciWorker)
    const model = parseReviewGame(createGameRecord({ pgn: sample, source: 'import' }, { id: 'real-engine-short' }))
    const controller = new AbortController()
    await expect(analyzeGame(model, 10, {
      signal: controller.signal,
      onProgress: count => { if (count === 4) controller.abort() },
    })).rejects.toMatchObject({ name: 'AbortError' })
    expect(NodeUciWorker.active).toBe(0)
    expect((await loadReview(model.gameId, 10)).positions).toHaveLength(4)
    const review = await analyzeGame(model, 10)
    expect(review.status).toBe('complete')
    expect(review.positions).toHaveLength(21)
    expect(review.moves).toHaveLength(20)
    expect(review.stats.w.count).toBe(10)
    expect(review.stats.b.count).toBe(10)
    for (const [i, position] of review.positions.entries()) {
      const board = new Chess(model.positions[i])
      expect(board.moves({ verbose: true }).some(move => move.lan === position.bestMove)).toBe(true)
      expect(position.pv[0]).toBe(position.bestMove)
      expect(['cp', 'mate']).toContain(position.score.type)
    }
    expect(NodeUciWorker.active).toBe(0)
    vi.stubGlobal('Worker', class { constructor() { throw Error('Cached review should not start an engine') } })
    expect((await analyzeGame(model, 10)).moves).toHaveLength(20)
  }, 120000)

  it.each([
    ['medium-special', 75],
    ['long-promotion', 132],
  ])('analyzes every position of %s', async (fixtureId, plies) => {
    vi.stubGlobal('Worker', NodeUciWorker)
    const pgn = fixtures.find(f => f.id === fixtureId).pgn
    const model = parseReviewGame(createGameRecord({ pgn, source: 'import' }, { id: `real-engine-${fixtureId}` }))
    const review = await analyzeGame(model, 8)
    expect(review.status).toBe('complete')
    expect(review.positions).toHaveLength(plies + 1)
    expect(review.moves).toHaveLength(plies)
    expect(review.stats.w.count + review.stats.b.count).toBe(plies)
    expect(NodeUciWorker.active).toBe(0)
    expect((await loadReview(model.gameId, 8)).status).toBe('complete')
  }, 240000)
})
