export function scoreSign(score) {
  if (!score) return 0
  if (score.type === 'mate') return score.winner === 'w' ? 1 : score.winner === 'b' ? -1 : Math.sign(score.value)
  return Math.sign(score.value)
}
export function scoreCp(score) {
  if (!score) return null
  if (score.type === 'mate') return scoreSign(score) * (10000 - Math.min(100, Math.abs(score.value)))
  return Math.max(-10000, Math.min(10000, score.value))
}
export { toWhiteScore } from '../engine/scores.js'
export function moverLoss(before, after, mover) {
  const a = scoreCp(before), b = scoreCp(after)
  if (a === null || b === null) return null
  return Math.max(0, (a - b) * (mover === 'w' ? 1 : -1))
}
export function whiteShare(score) {
  if (!score) return 0.5
  if (score.type === 'mate') return scoreSign(score) > 0 ? 0.98 : scoreSign(score) < 0 ? 0.02 : 0.5
  return Math.max(0.02, Math.min(0.98, 0.5 + Math.atan(score.value / 220) / Math.PI))
}
export function formatReviewScore(score) {
  if (!score) return '—'
  if (score.type === 'mate') return `${scoreSign(score) < 0 ? '−' : '+'}M${Math.abs(score.value)}`
  return `${score.value > 0 ? '+' : ''}${(score.value / 100).toFixed(2)}`
}
export function terminalScore(game) {
  if (game.isCheckmate()) return { type: 'mate', value: 0, winner: game.turn() === 'w' ? 'b' : 'w' }
  if (game.isDraw()) return { type: 'cp', value: 0 }
  return null
}
// Chess Academy accuracy uses a smooth penalty for lost centipawns.
export function moveAccuracy(loss) {
  if (loss === null || !Number.isFinite(loss)) return null
  return Math.round(100 * Math.exp(-Math.max(0, loss) / 180))
}
