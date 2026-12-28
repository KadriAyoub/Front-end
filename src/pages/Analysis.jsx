import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, RotateCcw, Sparkles } from 'lucide-react'
import { Button, ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import InteractiveBoard from '../components/chess/InteractiveBoard'
import MoveEntry from '../components/chess/MoveEntry'
import { useGameHistory } from '../services/chess/useGameHistory'
import { Chess } from 'chess.js'
import { gameStatus } from '../services/chess/rules'
import { analyzePosition, describeScore, variationToSan } from '../services/engine/stockfish'
import styles from './Pages.module.css'

export default function Analysis() {
  const [params] = useSearchParams()
  const history = useGameHistory(params.get('fen') || undefined, params.get('pgn'))
  const { game, cursor, moves, initialFen } = history
  const [orientation, setOrientation] = useState('white')
  const [depth, setDepth] = useState(12)
  const [running, setRunning] = useState(false)
  const [request, setRequest] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [evaluations, setEvaluations] = useState({})
  const [input, setInput] = useState('')
  const [format, setFormat] = useState('fen')
  const [inputError, setInputError] = useState('')
  const fen = game.fen()
  useEffect(() => {
    if (!running || game.isGameOver()) return
    const controller = new AbortController()
    analyzePosition(fen, depth, { signal: controller.signal, onInfo: info => setResult({ fen, ...info }) })
      .then(info => {
        setResult({ fen, ...info, done: true })
        if (info.score) setEvaluations(old => ({ ...old, [fen]: info.score }))
      })
      .catch(err => { if (err.name !== 'AbortError') { setError(err.message); setRunning(false) } })
    return () => controller.abort()
  }, [fen, depth, running, game, request])
  const current = running && result?.fen === fen ? result : null
  const score = current?.score || evaluations[fen]
  const pv = current?.pv ? variationToSan(fen, current.pv) : []
  const best = current?.bestMove ? variationToSan(fen, [current.bestMove])[0] : pv[0]
  const arrows = best && current?.pv?.[0] ? [{ startSquare: current.pv[0].slice(0, 2), endSquare: current.pv[0].slice(2, 4), color: '#63a6ffbb' }] : []
  const positions = useMemo(() => {
    const result = [initialFen]
    const replayGame = new Chess(initialFen)
    for (const move of moves) { replayGame.move(move); result.push(replayGame.fen()) }
    return result
  }, [initialFen, moves])
  const points = positions.flatMap((position, i) => {
    const s = evaluations[position]
    return s ? [`${12 + i / Math.max(1, moves.length) * 276},${65 - Math.max(-500, Math.min(500, s.type === 'mate' ? Math.sign(s.value) * 500 : s.value)) / 500 * 50}`] : []
  })
  function load(event) {
    event.preventDefault()
    try {
      if (!input.trim()) throw new Error('Enter a position first.')
      if (format === 'fen') history.loadFen(input)
      else history.loadPgn(input)
      setInputError(''); setInput(''); setResult(null); setEvaluations({})
    } catch { setInputError(`Invalid ${format.toUpperCase()}. Check the notation and try again.`) }
  }
  return <>
    <PageHeading title="Position analysis" description="Explore variations with the local Stockfish engine."><ButtonLink to="/import" secondary>Import Game</ButtonLink></PageHeading>
    <div className={styles.split}>
      <div className={styles.stack}>
        <Panel className={styles.boardPanel}><div className={styles.boardArea}>
          <InteractiveBoard game={game} onMove={history.move} orientation={orientation} arrows={arrows} />
        </div></Panel>
        <Panel className={styles.stack}>
          <div className={styles.toolbar}>
            <Button secondary onClick={() => history.go(0)} disabled={cursor === 0} aria-label="First move"><ChevronsLeft size={17} /></Button>
            <Button secondary onClick={() => history.go(cursor - 1)} disabled={cursor === 0} aria-label="Previous move"><ChevronLeft size={17} /></Button>
            <Button secondary onClick={() => history.go(cursor + 1)} disabled={cursor === moves.length} aria-label="Next move"><ChevronRight size={17} /></Button>
            <Button secondary onClick={() => history.go(moves.length)} disabled={cursor === moves.length} aria-label="Last move"><ChevronsRight size={17} /></Button>
            <Button secondary onClick={() => setOrientation(o => o === 'white' ? 'black' : 'white')}><RotateCcw size={16} /> Flip</Button>
          </div>
          <div className={styles.moveList}><button aria-current={cursor === 0} onClick={() => history.go(0)}>Start</button>
            {moves.map((m, i) => <button key={i} aria-current={cursor === i + 1} onClick={() => history.go(i + 1)}>{i + 1}. {m}</button>)}
          </div>
          <MoveEntry onMove={history.move} disabled={game.isGameOver()} />
        </Panel>
      </div>
      <div className={styles.stack}>
        <Panel className={styles.stack}>
          <h2 className={styles.panelTitle}>Engine analysis</h2>
          <div className={styles.status}>{gameStatus(game)}</div>
          <div><div className={styles.value}>{describeScore(score)}</div><p className={styles.muted}>Evaluation from White’s perspective</p></div>
          <label className={styles.field}>Analysis depth
            <select value={depth} onChange={e => setDepth(Number(e.target.value))}>
              {[8, 10, 12, 15, 18, 20].map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <Button onClick={() => {
            if (running && !current?.done) setRunning(false)
            else { setRunning(true); setRequest(r => r + 1) }
            setError(''); setResult(null)
          }} disabled={game.isGameOver()}>
            <Sparkles size={16} /> {running && !current?.done ? 'Stop analysis' : 'Analyze position'}
          </Button>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div><strong>Best move</strong><p className={styles.muted}>{best || 'Analyze a position to see the best move.'}</p></div>
          <div><strong>Principal variation</strong><p className={styles.pv}>{pv.join(' ') || '—'}</p></div>
          <ButtonLink secondary to={`/teacher?fen=${encodeURIComponent(fen)}`}>Ask teacher about position</ButtonLink>
        </Panel>
        <Panel className={styles.stack}>
          <h2 className={styles.panelTitle}>Evaluation history</h2>
          <svg className={styles.chart} viewBox="0 0 300 130" role="img" aria-label="Evaluation history for analyzed positions">
            <path d="M12 65h276" stroke="#425773" strokeDasharray="4 4" />
            {points.length > 1 && <polyline points={points.join(' ')} fill="none" stroke="#73a9ff" strokeWidth="3" />}
            {points.map((p, i) => <circle key={i} cx={p.split(',')[0]} cy={p.split(',')[1]} r="3" fill="#73a9ff" />)}
          </svg>
          <p className={styles.muted}>Evaluated positions appear as you navigate the game.</p>
        </Panel>
        <Panel className={styles.stack}>
          <h2 className={styles.panelTitle}>Load a position</h2>
          <form className={styles.stack} onSubmit={load}>
            <label className={styles.field}>Notation format<select value={format} onChange={e => { setFormat(e.target.value); setInputError('') }}><option value="fen">FEN</option><option value="pgn">PGN</option></select></label>
            <label className={styles.field}>{format.toUpperCase()} text<textarea value={input} maxLength={format === 'fen' ? 120 : 100000} onChange={e => { setInput(e.target.value); setInputError('') }} required /></label>
            {inputError && <p role="alert" className={styles.error}>{inputError}</p>}
            <Button type="submit" secondary>Load position</Button>
          </form>
        </Panel>
      </div>
    </div>
  </>
}
