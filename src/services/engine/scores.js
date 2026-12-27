// UCI reports scores from the side-to-move perspective.
export function toWhiteScore(score, turn) {
  if (!score) return null
  const value = score.value * (turn === 'w' ? 1 : -1)
  return score.type === 'mate'
    ? { ...score, value, winner: value > 0 ? 'w' : value < 0 ? 'b' : turn === 'w' ? 'b' : 'w' }
    : { ...score, value }
}
