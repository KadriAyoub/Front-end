import { Chess } from 'chess.js'
import fixtures from '../fixtures/review-games.json'
import { analyzePosition, parseInfo } from '../../src/services/engine/stockfish.js'
import { analyzeGame, loadReview } from '../../src/services/review/cache.js'
import { parseReviewGame, graphPoints, reviewKey } from '../../src/services/review/model.js'
import { whiteShare, scoreSign, formatReviewScore } from '../../src/services/review/evaluation.js'
import { checkRetry, continuationPosition } from '../../src/services/review/learning.js'
import { updateWorkspace } from '../../src/services/storage/store.js'

const NativeWorker = window.Worker
const workers = { created: 0, active: 0, peak: 0, terminated: 0 }
let rawPrimary = null
window.Worker = class AuditWorker extends NativeWorker {
  constructor(...args) {
    super(...args)
    workers.created++; workers.active++; workers.peak = Math.max(workers.peak, workers.active)
    this.addEventListener('message', ({ data }) => {
      const line = String(data)
      if (Number(line.match(/\bmultipv (\d+)/)?.[1] || 1) !== 1) return
      const info = parseInfo(line)
      if (info && (!rawPrimary || info.depth >= rawPrimary.depth)) rawPrimary = info
    })
  }
  terminate() {
    if (!this.closed) { this.closed = true; workers.active--; workers.terminated++ }
    return super.terminate()
  }
}
const status = document.querySelector('#progress')
const reportEl = document.querySelector('#report')
const button = document.querySelector('#run')
function assert(condition, message, errors) { if (!condition && errors.length < 30) errors.push(message) }
function legal(fen, uci) {
  if (!uci) return false
  try {
    const game = new Chess(fen)
    return Boolean(game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }))
  } catch { return false }
}
function validate(review, fixture) {
  const errors = [], { model, positions, moves, stats } = review
  assert(positions.length === fixture.plies + 1, 'Position count mismatch', errors)
  const points = graphPoints(positions, moves, whiteShare)
  assert(points.length === positions.length && points.every((p, i) => p.index === i && (i === 0 || p.type === moves[i - 1].type)), 'Graph index or classification mismatch', errors)
  const counts = { w: 0, b: 0 }, sums = { w: 0, b: 0 }
  let retries = 0, arrows = 0, mates = 0, swings = 0
  const special = []
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i], turn = model.positions[i].split(' ')[1]
    assert(m.mover === turn && m.before === model.positions[i] && m.after === model.positions[i + 1], 'Move identity mismatch at ' + i, errors)
    assert(m.beforeScore === positions[i].score && m.afterScore === positions[i + 1].score, 'Score association mismatch at ' + i, errors)
    assert(points[i].share >= 0.02 && points[i].share <= 0.98, 'Graph scale out of bounds at ' + i, errors)
    const cp = s => s.type === 'mate' ? scoreSign(s) * (10000 - Math.min(100, Math.abs(s.value))) : Math.max(-10000, Math.min(10000, s.value))
    const loss = Math.max(0, (cp(m.beforeScore) - cp(m.afterScore)) * (turn === 'w' ? 1 : -1))
    assert(m.loss === loss, 'Mover loss mismatch at ' + i, errors)
    const accuracyLoss = m.bestMove === m.uci || m.type === 'forced' ? 0 : loss
    const accuracy = Math.round(100 * Math.exp(-accuracyLoss / 180))
    counts[turn]++; sums[turn] += accuracy
    assert(m.accuracy === accuracy, 'Move accuracy mismatch at ' + i, errors)
    if (m.bestMove) {
      assert(legal(m.before, m.bestMove), 'Illegal best arrow at ' + i, errors); arrows++
    }
    if (m.beforeScore.type === 'mate' || m.afterScore.type === 'mate') mates++
    if (m.loss >= 250) swings++
    if (['mistake', 'miss', 'blunder'].includes(m.type) && m.bestMove) {
      const answer = checkRetry(m, m.bestMove, m.bestMove.slice(0, 2), m.bestMove.slice(2, 4), m.bestMove[4] || 'q')
      assert(answer.legal && answer.correct, 'Correct retry rejected at ' + i, errors)
      assert(continuationPosition(m.before, m.pv, 0).fen === new Chess(m.before).fen(), 'Retry position changed at ' + i, errors)
      const other = new Chess(m.before).moves({ verbose: true }).find(x => x.lan !== m.bestMove)
      if (other) {
        const wrong = checkRetry(m, m.bestMove, other.from, other.to, other.promotion || 'q')
        assert(wrong.legal && !wrong.correct, 'Wrong retry accepted at ' + i, errors)
      }
      retries++
    }
    if (['brilliant', 'great', 'miss'].includes(m.type) && special.length < 12) {
      special.push({ ply: i + 1, san: m.san, type: m.type, loss: m.loss, best: m.bestMove,
        before: formatReviewScore(m.beforeScore), after: formatReviewScore(m.afterScore), pv: m.pv.slice(0, 4) })
    }
  }
  for (const side of ['w', 'b']) {
    assert(stats[side].count === counts[side], side + ' move count mismatch', errors)
    assert(stats[side].accuracy === (counts[side] ? Math.round(sums[side] / counts[side]) : null), side + ' accuracy mismatch', errors)
  }
  return { errors, positions: positions.length, arrows, retries, mateScoreMoves: mates, swings,
    stats, special, terminal: model.terminal.at(-1), lastScore: formatReviewScore(positions.at(-1).score) }
}
button.addEventListener('click', async () => {
  button.disabled = true
  const runId = Date.now().toString(36)
  const results = []
  const started = performance.now()
  try {
    const games = fixtures.map(f => ({ ...f, id: 'audit-' + runId + '-' + f.id, status: f.result, date: new Date().toISOString() }))
    await updateWorkspace(w => ({ ...w, games: [...games, ...w.games].slice(0, 100) }))
    const links = document.querySelector('#links')
    links.innerHTML = '<h2>Review links</h2>'
    const ul = document.createElement('ul'); links.append(ul)
    for (const game of games) {
      const li = document.createElement('li'), link = document.createElement('a')
      link.href = '/review/' + game.id; link.textContent = game.id; li.append(link); ul.append(li)
    }
    for (const fixture of games) {
      const model = parseReviewGame(fixture)
      const t = performance.now(), initialWorkers = workers.created
      let searches = 0, perspectiveErrors = []
      async function analyze(fen, depth, options) {
        rawPrimary = null
        const result = await analyzePosition(fen, depth, options)
        searches++
        const sign = fen.split(' ')[1] === 'w' ? 1 : -1
        assert(rawPrimary && result.score.type === rawPrimary.score.type && result.score.value === rawPrimary.score.value * sign,
          'Raw UCI perspective mismatch at search ' + searches, perspectiveErrors)
        return result
      }
      const review = await analyzeGame(model, 8, { analyze, onProgress: (n, total) => {
        status.textContent = fixture.id + ' · ' + n + ' / ' + total + ' positions'
      } })
      const checks = validate(review, fixture)
      const cached = await loadReview(model.gameId, 8)
      assert(cached?.status === 'complete' && cached.positions.length === review.positions.length, 'Cache read mismatch', checks.errors)
      assert(!(await loadReview(model.gameId, 10)) && reviewKey(model.gameId, 8) !== reviewKey(model.gameId, 10), 'Depth cache collision', checks.errors)
      results.push({ id: fixture.id, white: fixture.white, black: fixture.black, plies: fixture.plies,
        source: fixture.source, terminal: fixture.terminal, searches, workers: workers.created - initialWorkers,
        seconds: Math.round((performance.now() - t) / 1000), perspectiveErrors, ...checks })
      reportEl.textContent = JSON.stringify(results, null, 2)
    }
    const model = parseReviewGame({ ...games[0], id: 'cancel-' + runId })
    const controller = new AbortController()
    let cancelled = false
    try {
      await analyzeGame(model, 8, { signal: controller.signal, onProgress: n => { if (n === 3) controller.abort() } })
    } catch (error) { cancelled = error.name === 'AbortError' }
    const partial = await loadReview(model.gameId, 8)
    const completed = await analyzeGame(model, 8)
    let unexpectedSearch = false
    await analyzeGame(model, 8, { analyze: async () => { unexpectedSearch = true; throw Error('Cache miss') } })
    const report = { date: new Date().toISOString(), userAgent: navigator.userAgent, depth: 8, results,
      cancellation: { cancelled, partialPositions: partial?.positions.length, completed: completed.status === 'complete', unexpectedSearch },
      workers: { ...workers }, seconds: Math.round((performance.now() - started) / 1000) }
    reportEl.textContent = JSON.stringify(report, null, 2)
    const response = await fetch('/__review-audit/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report) })
    status.textContent = response.ok ? 'Audit complete. Report saved.' : 'Audit complete. Report could not be saved.'
  } catch (error) {
    status.textContent = 'Audit failed: ' + error.message
    reportEl.textContent = JSON.stringify({ results, workers, error: error.stack || error.message }, null, 2)
  } finally { button.disabled = false }
})
