import { getDatabase } from '../storage/store.js'
import { analyzePosition, createAnalysisSession } from '../engine/stockfish.js'
import { DEFAULT_DEPTH, ENGINE_VERSION, REVIEW_VERSION, reviewKey, summarizeReview } from './model.js'

export async function loadReview(id, depth = DEFAULT_DEPTH) {
  return (await getDatabase()).get('reviews', reviewKey(id, depth))
}
export async function saveReview(review) {
  const db = await getDatabase()
  const tx = db.transaction('reviews', 'readwrite')
  const old = await tx.store.get(review.key)
  if (!old || old.model.pgn !== review.model.pgn || (old.status !== 'complete' && (review.status === 'complete' || old.positions.length <= review.positions.length))) {
    await tx.store.put(review, review.key)
  }
  await tx.done
}
export async function analyzeGame(model, depth, { signal, onProgress, analyze = analyzePosition } = {}) {
  const key = reviewKey(model.gameId, depth)
  let review = await loadReview(model.gameId, depth)
  if (review?.status === 'complete' && review.model.pgn === model.pgn) return review
  if (!review || review.version !== REVIEW_VERSION || review.model.pgn !== model.pgn) {
    review = { key, version: REVIEW_VERSION, engine: ENGINE_VERSION, depth, status: 'partial',
      model, positions: [], updatedAt: new Date().toISOString() }
  }
  const session = createAnalysisSession()
  try {
    onProgress?.(review.positions.length, model.positions.length)
    for (let i = review.positions.length; i < model.positions.length; i++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const terminal = model.terminal[i]
      let result
      if (terminal) result = { score: terminal, bestMove: null, pv: [], depth, alternatives: [] }
      else {
        result = await analyze(model.positions[i], depth, { signal, multiPv: 2, session })
        if (!result?.score || !result.bestMove || !result.pv?.length || result.depth < depth || result.pv[0] !== result.bestMove) throw new Error('The engine returned incomplete analysis. Resume to retry.')
      }
      review = { ...review, positions: [...review.positions, result], updatedAt: new Date().toISOString() }
      await saveReview(review)
      onProgress?.(i + 1, model.positions.length)
    }
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    review = { ...review, ...summarizeReview(model, review.positions), status: 'complete', updatedAt: new Date().toISOString() }
    await saveReview(review)
    return review
  } finally { session.close() }
}
