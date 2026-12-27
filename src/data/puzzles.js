export const puzzles = [
  { id: 'back-rank', title: 'Back-rank mate', theme: 'Back rank', fen: '6k1/pp3ppp/n1p5/8/8/2P5/PP3PPP/4R1K1 w - - 0 1', hint: 'The black king has no escape square. Look for a rook check.' },
  { id: 'queen-net', title: 'Queen and king', theme: 'Mate in one', fen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', hint: 'Your king supports the queen near the edge of the board.' },
  { id: 'rook-net', title: 'Rook ladder', theme: 'Mate in one', fen: '7k/6pp/8/8/8/8/5PPP/R4RK1 w - - 0 1', hint: 'One rook can give a check along the back rank.' },
]
export function dailyPuzzle(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
  return puzzles[day % puzzles.length]
}
