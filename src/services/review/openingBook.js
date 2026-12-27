import { Chess } from 'chess.js'

// Small, curated reference book of named classical opening lines. Only exact
// prefixes from the standard starting position count as book moves.
export const openingLines = [
  ['Ruy López', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
  ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3'],
  ['Scotch Game', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'],
  ['Petrov Defense', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3'],
  ['Sicilian Defense', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'],
  ['French Defense', 'e4 e6 d4 d5 Nc3 Nf6'],
  ['Caro-Kann Defense', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4'],
  ['Queen’s Gambit', 'd4 d5 c4 e6 Nc3 Nf6'],
  ['Queen’s Gambit Accepted', 'd4 d5 c4 dxc4 Nf3 Nf6'],
  ['King’s Indian Defense', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
  ['English Opening', 'c4 e5 Nc3 Nf6'],
  ['Réti Opening', 'Nf3 d5 c4'],
]
let prefixes
function getPrefixes() {
  if (!prefixes) {
    prefixes = new Map()
    for (const [name, text] of openingLines) {
      const game = new Chess()
      const path = []
      for (const san of text.split(' ')) {
        const move = game.move(san)
        path.push(move.lan)
        const key = path.join(' ')
        const existing = prefixes.get(key)
        prefixes.set(key, existing && existing !== name ? 'shared' : name)
      }
    }
  }
  return prefixes
}
export function bookName(initialFen, uciMoves) {
  if (initialFen !== new Chess().fen()) return null
  return getPrefixes().get(uciMoves.join(' ')) || null
}
