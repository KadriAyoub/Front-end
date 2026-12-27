import { useCallback, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { parsePgn, replay, START_FEN } from './history'

export function useGameHistory(startFen = START_FEN, startPgn = null) {
  const [history, setHistory] = useState(() => {
    if (startPgn) {
      try { return parsePgn(startPgn) } catch { /* Fall back to the supplied FEN. */ }
    }
    let initialFen = START_FEN
    try { initialFen = new Chess(startFen).fen() } catch { /* Use the starting position for invalid links. */ }
    return { initialFen, moves: [], cursor: 0 }
  })
  const game = useMemo(() => replay(history.initialFen, history.moves, history.cursor), [history])
  const move = useCallback((from, to, promotion = 'q') => {
    try {
      const copy = replay(history.initialFen, history.moves, history.cursor)
      const result = copy.move({ from, to, promotion })
      if (!result) return false
      setHistory({ ...history, moves: [...history.moves.slice(0, history.cursor), result.san], cursor: history.cursor + 1 })
      return true
    } catch { return false }
  }, [history])
  function moveSan(san) {
    try {
      const copy = replay(history.initialFen, history.moves, history.cursor)
      const result = copy.move(san)
      setHistory({ ...history, moves: [...history.moves.slice(0, history.cursor), result.san], cursor: history.cursor + 1 })
      return true
    } catch { return false }
  }
  function go(cursor) { setHistory(h => ({ ...h, cursor: Math.max(0, Math.min(h.moves.length, cursor)) })) }
  function reset() { setHistory({ initialFen: START_FEN, moves: [], cursor: 0 }) }
  function loadFen(fen) {
    const valid = new Chess(fen.trim())
    setHistory({ initialFen: valid.fen(), moves: [], cursor: 0 })
  }
  function loadPgn(pgn) { setHistory(parsePgn(pgn)) }
  return { ...history, game, move, moveSan, go, reset, loadFen, loadPgn }
}
