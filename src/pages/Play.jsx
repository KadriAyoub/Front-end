import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, RotateCw, Undo2, Flag } from 'lucide-react'
import { Button, ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import InteractiveBoard from '../components/chess/InteractiveBoard'
import MoveEntry from '../components/chess/MoveEntry'
import { useGameHistory } from '../services/chess/useGameHistory'
import { replay } from '../services/chess/history'
import { exportGamePgn, gameStatus, tryMove } from '../services/chess/rules'
import { playMoveSound } from '../services/chess/sound'
import { analyzePosition } from '../services/engine/stockfish'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Pages.module.css'

export default function Play() {
  const history = useGameHistory()
  const { game, moves, cursor, initialFen, move: commitHistory } = history
  const { settings, recordGame } = useWorkspace()
  const [side, setSide] = useState('w')
  const [nextSide, setNextSide] = useState('w')
  const [orientation, setOrientation] = useState('white')
  const [resigned, setResigned] = useState(false)
  const [recorded, setRecorded] = useState(false)
  const [finishedGameId, setFinishedGameId] = useState(null)
  const [engineError, setEngineError] = useState('')
  const [retry, setRetry] = useState(0)
  const fen = game.fen()
  const waiting = game.turn() !== side && !game.isGameOver() && !resigned

  const commitMove = useCallback((from, to, promotion = 'q') => {
    const copy = replay(initialFen, moves, cursor)
    if (!tryMove(copy, from, to, promotion) || !commitHistory(from, to, promotion)) return false
    playMoveSound(settings.sound)
    if (copy.isGameOver()) {
      recordGame({ status: gameStatus(copy), pgn: exportGamePgn(copy) }).then(setFinishedGameId)
      setRecorded(true)
    }
    return true
  }, [initialFen, moves, cursor, commitHistory, settings.sound, recordGame])

  useEffect(() => {
    if (!waiting) return
    const controller = new AbortController()
    analyzePosition(fen, 8, { signal: controller.signal }).then(result => {
      if (!result.bestMove) throw new Error('Engine returned no move.')
      commitMove(result.bestMove.slice(0, 2), result.bestMove.slice(2, 4), result.bestMove[4] || 'q')
    }).catch(error => { if (error.name !== 'AbortError') setEngineError(error.message) })
    return () => controller.abort()
  }, [fen, waiting, retry, commitMove])

  function move(from, to, promotion) {
    if (waiting || resigned || game.isGameOver()) return false
    return commitMove(from, to, promotion)
  }
  function reset(newSide = side) {
    history.reset(); setResigned(false); setRecorded(false); setFinishedGameId(null); setEngineError('')
    setSide(newSide); setOrientation(newSide === 'w' ? 'white' : 'black')
  }
  function undo() {
    if (resigned || recorded) return
    let target = Math.max(0, cursor - 1)
    while (target > 0 && (target % 2 === 0 ? 'w' : 'b') !== side) target--
    history.go(target)
    setEngineError('')
  }
  function resign() {
    if (resigned || game.isGameOver()) return
    setResigned(true); setRecorded(true)
    recordGame({ status: `${side === 'w' ? 'White' : 'Black'} resigned · ${side === 'w' ? 'Black' : 'White'} wins`, pgn: exportGamePgn(game, side === 'w' ? '0-1' : '1-0') }).then(setFinishedGameId)
  }
  return <>
    <PageHeading title="Play" description="Practice against the local Stockfish engine." />
    <div className={styles.split}>
      <Panel className={styles.boardPanel}><div className={styles.boardArea}>
        <InteractiveBoard game={game} onMove={move} orientation={orientation} enabled={!waiting && !resigned && !game.isGameOver()} />
      </div></Panel>
      <div className={styles.stack}>
        <Panel className={styles.stack}>
          <h2 className={styles.panelTitle}>Game controls</h2>
          <div className={styles.status} role="status">{resigned ? 'Game ended by resignation' : engineError && waiting ? 'Engine paused' : waiting ? 'Stockfish is thinking…' : gameStatus(game)}</div>
          {engineError && <div className={styles.error} role="alert">{engineError} <Button secondary onClick={() => { setEngineError(''); setRetry(r => r + 1) }}>Retry</Button></div>}
          <label className={styles.field}>Next game side
            <select value={nextSide} onChange={e => setNextSide(e.target.value)}><option value="w">White</option><option value="b">Black</option></select>
          </label>
          <div className={styles.toolbar}>
            <Button onClick={() => reset(nextSide)}><RotateCw size={16} /> New game</Button>
            <Button secondary onClick={() => reset()} disabled={!cursor && !resigned}><RotateCcw size={16} /> Restart</Button>
            <Button secondary onClick={undo} disabled={cursor <= (side === 'b' ? 1 : 0) || recorded || resigned}><Undo2 size={16} /> Undo</Button>
            <Button secondary onClick={() => setOrientation(o => o === 'white' ? 'black' : 'white')}>Flip</Button>
            <Button secondary onClick={resign} disabled={resigned || game.isGameOver() || !cursor}><Flag size={16} /> Resign</Button>
          </div>
          {finishedGameId && <ButtonLink to={`/review/${finishedGameId}`}>Review Game</ButtonLink>}
          <MoveEntry onMove={move} disabled={waiting || resigned || game.isGameOver()} />
          <ButtonLink secondary to={`/analysis?fen=${encodeURIComponent(fen)}`}>Analyze position</ButtonLink>
          <p className={styles.muted}>Drag a piece, select two squares, or enter a coordinate move. Promotions default to a queen.</p>
        </Panel>
        <Panel><h2 className={styles.panelTitle}>Move list</h2>
          <p className={styles.pv}>{cursor ? moves.slice(0, cursor).map((m, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${m}`).join(' ') : 'Your moves will appear here.'}</p>
        </Panel>
      </div>
    </div>
  </>
}
