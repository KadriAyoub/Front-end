import { useState } from 'react'
import ChessBoard from './ChessBoard'

export default function InteractiveBoard({ game, onMove, orientation = 'white', enabled = true, arrows }) {
  const [selection, setSelection] = useState(null)
  const fen = game.fen()
  const selected = selection?.fen === fen ? selection.square : null
  const legal = selected ? game.moves({ square: selected, verbose: true }) : []
  const squareStyles = Object.fromEntries(legal.map(m => [m.to, { background: 'radial-gradient(circle, #1d4d79aa 22%, transparent 25%)' }]))
  if (selected) squareStyles[selected] = { backgroundColor: '#e8b657aa' }
  function move(from, to) {
    if (!enabled) return false
    const accepted = onMove(from, to)
    if (accepted) setSelection(null)
    return accepted
  }
  function click(square) {
    if (!enabled) return
    if (selected && selected !== square && move(selected, square)) return
    const piece = game.get(square)
    setSelection(piece?.color === game.turn() && selected !== square ? { square, fen } : null)
  }
  return <ChessBoard position={fen} orientation={orientation} onMove={enabled ? move : undefined}
    onSquareClick={click} squareStyles={squareStyles} arrows={arrows} />
}
