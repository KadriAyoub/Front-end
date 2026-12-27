import { useState } from 'react'
import { Lightbulb, RotateCcw, CheckCircle2 } from 'lucide-react'
import { Button, PageHeading, Panel } from '../components/common/Ui'
import InteractiveBoard from '../components/chess/InteractiveBoard'
import MoveEntry from '../components/chess/MoveEntry'
import { dailyPuzzle, puzzles } from '../data/puzzles'
import { createGame, isMatingMove, tryMove } from '../services/chess/rules'
import { playMoveSound } from '../services/chess/sound'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Pages.module.css'

export default function Puzzles() {
  const [puzzle, setPuzzle] = useState(dailyPuzzle)
  const [fen, setFen] = useState(() => dailyPuzzle().fen)
  const [hint, setHint] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [solved, setSolved] = useState(false)
  const { recordAttempt, settings } = useWorkspace()
  const game = createGame(fen)
  function move(from, to, promotion) {
    if (solved) return false
    const test = createGame(puzzle.fen)
    if (!tryMove(test, from, to, promotion)) return false
    const correct = isMatingMove(puzzle.fen, from, to, promotion)
    recordAttempt({ id: puzzle.id, correct })
    if (correct) {
      setFen(test.fen()); setSolved(true); setFeedback('Checkmate! You found the winning move.'); playMoveSound(settings.sound)
    } else setFeedback('That move is legal, but it does not deliver checkmate. Try again.')
    return true
  }
  function select(p) { setPuzzle(p); setFen(p.fen); setHint(false); setFeedback(''); setSolved(false) }
  return <>
    <PageHeading title="Chess puzzles" description="Train your tactical vision one position at a time." />
    <div className={styles.split}>
      <Panel className={styles.boardPanel}><div className={styles.boardArea}><InteractiveBoard game={game} onMove={move} enabled={!solved} /></div></Panel>
      <div className={styles.stack}>
        <Panel className={styles.stack}>
          <span className={styles.badge}>Tactics · Mate in one</span>
          <h2 className={styles.panelTitle}>{puzzle.title}</h2>
          <p className={styles.muted}>White to move. Find a move that delivers checkmate.</p>
          {feedback && <div role="status" className={solved ? styles.status : styles.muted}>{solved && <CheckCircle2 size={17} />} {feedback}</div>}
          <div className={styles.toolbar}>
            <Button secondary onClick={() => setHint(h => !h)}><Lightbulb size={16} /> {hint ? 'Hide hint' : 'Show hint'}</Button>
            <Button secondary onClick={() => select(puzzle)}><RotateCcw size={16} /> Reset</Button>
          </div>
          {hint && <p className={styles.muted}>{puzzle.hint}</p>}
          <MoveEntry onMove={move} disabled={solved} />
        </Panel>
        <Panel className={styles.stack}>
          <h2 className={styles.panelTitle}>Puzzle library</h2>
          {puzzles.map(p => <Button key={p.id} secondary={p.id !== puzzle.id} onClick={() => select(p)}>{p.title}</Button>)}
        </Panel>
      </div>
    </div>
  </>
}
