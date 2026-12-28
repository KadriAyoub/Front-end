import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, RotateCcw, FlipVertical2 } from 'lucide-react'
import { Chess } from 'chess.js'
import { ButtonLink, PageHeading } from '../components/common/Ui'
import ChessBoard from '../components/chess/ChessBoard'
import InteractiveBoard from '../components/chess/InteractiveBoard'
import MoveEntry from '../components/chess/MoveEntry'
import { ClassBadge, EvaluationBar, EvaluationGraph, MoveList } from '../components/review/ReviewVisuals'
import ReviewSummary from '../components/review/ReviewSummary'
import { analyzeGame, loadReview } from '../services/review/cache'
import { adjacentMoment, DEFAULT_DEPTH, DEPTHS, parseReviewGame } from '../services/review/model'
import { checkRetry, continuationPosition } from '../services/review/learning'
import { coachReviewUrl } from '../services/review/coach'
import { formatReviewScore } from '../services/review/evaluation'
import { variationToSan } from '../services/engine/stockfish'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from '../components/review/Review.module.css'

function useReviewAnalysis(model, depth) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'loading', count: 0 })
  const controllerRef = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    controllerRef.current = controller
    let active = true
    async function run() {
      setState({ status: 'loading', count: 0 })
      try {
        const cached = await loadReview(model.gameId, depth)
        if (!active) return
        if (controller.signal.aborted) { setState({ status: 'paused' }); return }
        if (cached?.status === 'complete' && cached.model.pgn === model.pgn) {
          setState({ status: 'complete', review: cached })
          return
        }
        const review = await analyzeGame(model, depth, { signal: controller.signal,
          onProgress: count => { if (active) setState({ status: 'running', count }) } })
        if (active) setState({ status: 'complete', review })
      } catch (error) {
        if (active) setState(error.name === 'AbortError' ? { status: 'paused' } : { status: 'error', error: error.message })
      }
    }
    run()
    return () => { active = false; controller.abort() }
  }, [model, depth, attempt])
  return { ...state, cancel: () => controllerRef.current?.abort(), resume: () => setAttempt(n => n + 1) }
}

function Control({ children, ...props }) {
  return <button className={styles.control} {...props}>{children}</button>
}
function moveLabel(move) {
  return `${move.number}${move.mover === 'w' ? '.' : '...'} ${move.san}`
}
function ReviewSession({ model, depth, header }) {
  const analysis = useReviewAnalysis(model, depth)
  const review = analysis.review
  const [cursor, setCursor] = useState(1)
  const [orientation, setOrientation] = useState('white')
  const [showBadge, setShowBadge] = useState(true)
  const [preview, setPreview] = useState(null)
  const [retryFen, setRetryFen] = useState(null)
  const [feedback, setFeedback] = useState('')
  const selected = review?.moves[cursor - 1]
  const total = model.moves.length
  function navigate(index) {
    setCursor(Math.max(0, Math.min(total, index)))
    setPreview(null); setFeedback(''); setRetryFen(null)
  }
  useEffect(() => {
    if (!review) return
    function keydown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable) return
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        setCursor(n => Math.max(0, Math.min(total, n + (event.key === 'ArrowRight' ? 1 : -1))))
        setPreview(null); setFeedback(''); setRetryFen(null)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [review, total])
  if (!review) return <div className={styles.loadingReview}>{header}<section className={styles.card}>
    <div className={styles.progress} role="status">
      <h2>{analysis.status === 'error' ? 'Analysis could not finish' : analysis.status === 'paused' ? 'Analysis paused' : 'Analyzing game with Stockfish'}</h2>
      {analysis.status === 'error' ? <p className={styles.error}>{analysis.error}</p> :
        analysis.status === 'paused' ? <p>Your completed positions have been saved.</p> :
          <><p>Evaluating each position locally. Longer games and higher depths take more time.</p>
            <progress max={model.positions.length} value={analysis.count || 0} />
            <span>{analysis.count || 0} of {model.positions.length} positions</span></>}
      {['error', 'paused'].includes(analysis.status) ?
        <Control onClick={analysis.resume}><RotateCcw size={16} /> Resume analysis</Control> :
        <Control onClick={analysis.cancel}>Cancel analysis</Control>}
    </div>
  </section></div>

  const previewMove = preview ? review.moves[preview.index - 1] : null
  const variation = preview?.kind === 'variation' && previewMove ? continuationPosition(previewMove.before, previewMove.pv, preview.step) : null
  const boardFen = preview?.kind === 'retry' ? retryFen || previewMove.before :
    variation?.fen || (preview?.kind === 'best' ? previewMove.before : model.positions[cursor])
  const boardMove = !preview && selected ? selected : null
  const square = boardMove?.to
  const file = square ? square.charCodeAt(0) - 97 : 0
  const rank = square ? Number(square[1]) : 0
  const badgeLeft = orientation === 'white' ? file : 7 - file
  const badgeTop = orientation === 'white' ? 8 - rank : rank - 1
  const arrows = preview?.kind === 'best' && previewMove.bestMove ?
    [{ startSquare: previewMove.bestMove.slice(0, 2), endSquare: previewMove.bestMove.slice(2, 4), color: '#71b5ffbb' }] : []
  const squareStyles = boardMove ? { [boardMove.from]: { backgroundColor: '#e8bf5e88' }, [boardMove.to]: { backgroundColor: '#e8bf5eaa' } } : {}
  const retryGame = preview?.kind === 'retry' ? new Chess(retryFen || previewMove.before) : null
  function tryAnswer(from, to, promotion = 'q') {
    const result = checkRetry(previewMove, previewMove.bestMove, from, to, promotion)
    if (!result.legal) { setFeedback('That move is illegal. Try again.'); return false }
    if (!result.correct) { setFeedback('Legal move, but the engine prefers another. Try again.'); return false }
    setRetryFen(result.fen); setFeedback(`Correct. ${result.san} is the engine’s first choice.`)
    return true
  }
  const previous = adjacentMoment(review.keyMoments, cursor, -1)
  const next = adjacentMoment(review.keyMoments, cursor, 1)
  return <div className={styles.layout}>
    <div className={styles.column}>
      <div className={styles.positionArea}>
      <section className={styles.card}>
        <div className={styles.cardHeader}><h2>{preview ? ({ best: 'Best move preview', variation: 'Engine continuation', retry: 'Find the best move' }[preview.kind]) : 'Game position'}</h2>
          <span>{preview ? moveLabel(previewMove) : cursor === 0 ? 'Starting position' : moveLabel(selected)}</span></div>
        <div className={styles.boardRow}>
          <EvaluationBar score={preview && ((preview.kind === 'variation' && preview.step > 0) || retryFen) ? null : review.positions[preview ? preview.index - 1 : cursor]?.score} orientation={orientation} />
          <div className={styles.boardWrap}>
            {retryGame ? <InteractiveBoard game={retryGame} onMove={tryAnswer} orientation={orientation} enabled={!retryFen} /> :
              <ChessBoard position={boardFen} orientation={orientation} squareStyles={squareStyles} arrows={arrows} />}
            {showBadge && boardMove && <div className={styles.boardBadge} style={{ left: `${badgeLeft * 12.5 + 10.3}%`, top: `${badgeTop * 12.5 + 2.2}%` }}><ClassBadge type={boardMove.type} /></div>}
          </div>
        </div>
        {preview?.kind === 'retry' && <><p role="status" className={styles.note}>{feedback || 'Play the move you think Stockfish prefers.'}</p>
          <MoveEntry onMove={tryAnswer} disabled={Boolean(retryFen)} reportRejected={false} /></>}
        {preview?.kind === 'variation' && <div className={styles.detail}>
          <p>{variation.san.join(' ') || 'Starting position of the variation'}</p>
          <div className={styles.toolbar}>
            <Control disabled={preview.step === 0} onClick={() => setPreview({ ...preview, step: preview.step - 1 })}>Previous step</Control>
            <span className={styles.note}>{preview.step} / {previewMove.pv.length}</span>
            <Control disabled={preview.step >= previewMove.pv.length} onClick={() => setPreview({ ...preview, step: preview.step + 1 })}>Next step</Control>
          </div>
        </div>}
        {preview && <div className={styles.toolbar}><Control onClick={() => { setPreview(null); setFeedback(''); setRetryFen(null) }}>Return to game</Control></div>}
      </section>
      <section className={`${styles.card} ${styles.moveReview}`}>
        {selected ? <div className={styles.detail}>
          <h3>{moveLabel(selected)} <ClassBadge type={selected.type} name /></h3>
          <p>Evaluation {formatReviewScore(selected.beforeScore)} → {formatReviewScore(selected.afterScore)} · Loss {Math.round(selected.loss)} cp</p>
          <div className={styles.detailBlock}><strong>Played move</strong><p>{selected.played} {selected.explanation}</p></div>
          {['mistake', 'miss', 'blunder'].includes(selected.type) && <Control disabled={!selected.bestMove}
            onClick={() => { setRetryFen(null); setFeedback(''); setPreview({ kind: 'retry', index: cursor }) }}>Retry</Control>}
        </div> : <p className={styles.note}>Select a move to see its analysis.</p>}
      </section>
      </div>
      <div className={styles.boardFooter}>
        <section className={`${styles.card} ${styles.boardControls}`}>
          <div className={styles.toolbar}>
            <Control aria-label="First position" onClick={() => navigate(0)} disabled={cursor === 0 && !preview}><ChevronsLeft size={17} /></Control>
            <Control aria-label="Previous move" onClick={() => navigate(cursor - 1)} disabled={cursor === 0}><ChevronLeft size={17} /></Control>
            <Control aria-label="Next move" onClick={() => navigate(cursor + 1)} disabled={cursor === total}><ChevronRight size={17} /></Control>
            <Control aria-label="Last position" onClick={() => navigate(total)} disabled={cursor === total}><ChevronsRight size={17} /></Control>
            <Control onClick={() => setOrientation(o => o === 'white' ? 'black' : 'white')}><FlipVertical2 size={16} /> Flip</Control>
            <label className={styles.note}><input type="checkbox" checked={showBadge} onChange={e => setShowBadge(e.target.checked)} /> Board icons</label>
            {selected && <span className={styles.engineInline}>
              <strong>Engine’s best move</strong> {selected.bestMove ? variationToSan(selected.before, [selected.bestMove])[0] || '—' : '—'}
              <Control disabled={!selected.bestMove} onClick={() => setPreview({ kind: 'best', index: cursor })}>Best move</Control>
              <Control disabled={!selected.pv.length} onClick={() => setPreview({ kind: 'variation', index: cursor, step: 0 })}>Show continuation</Control>
            </span>}
          </div>
          <div className={styles.toolbar}>
            <Control disabled={previous === null} onClick={() => navigate(previous)}>Previous key moment</Control>
            <Control disabled={next === null} onClick={() => navigate(next)}>Next key moment</Control>
          </div>
        </section>
        <section className={`${styles.card} ${styles.variationCard}`}>
          <strong>Principal Variation</strong>
          {selected && <p>{variationToSan(selected.before, selected.pv).join(' ') || '—'}</p>}
          {selected && <Link className={styles.control} to={coachReviewUrl(selected)}>Ask teacher about this move</Link>}
        </section>
      </div>
    </div>
    <div className={styles.column}>
      {header}
      <EvaluationGraph positions={review.positions} moves={review.moves} cursor={cursor} onNavigate={navigate} />
      <ReviewSummary review={review} />
      <MoveList moves={review.moves} cursor={cursor} onNavigate={navigate} />
    </div>
  </div>
}
export default function Review() {
  const { gameId } = useParams()
  const { games } = useWorkspace()
  const game = games.find(g => g.id === gameId)
  const [depth, setDepth] = useState(DEFAULT_DEPTH)
  const parsed = useMemo(() => {
    if (!game) return {}
    try { return { model: parseReviewGame(game) } } catch (error) { return { error: error.message } }
  }, [game])
  const header = <>
    <div className={styles.reviewTitle}><PageHeading className="reviewHeading" title="Game Review" description={game?.source === 'import' && game.metadata ? `${game.metadata.white} vs ${game.metadata.black} · Imported game` : "Explore the game with local Stockfish analysis."} /></div>
    <div className={styles.settings}>
      <Link to="/games">Game history</Link>
      <label>Analysis depth <select value={depth} onChange={e => setDepth(Number(e.target.value))}>
        {DEPTHS.map(d => <option key={d} value={d}>{d}</option>)}
      </select></label>
    </div>
  </>
  return !game ? <div className={styles.loadingReview}>{header}<section className={styles.card}><h2>Game not found</h2><p>This game is not in your local history.</p><ButtonLink to="/games">Open game history</ButtonLink></section></div> :
      parsed.error ? <section className={styles.card} role="alert"><h2>Unable to review game</h2><p>{parsed.error}</p></section> :
        <>{parsed.model.incomplete && <p className={styles.note} role="status">This PGN has no recorded result. Analysis covers the available moves.</p>}
          <ReviewSession key={`${gameId}:${depth}`} model={parsed.model} depth={depth} header={header} /></>
}
