import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import { MAX_PGN_BYTES, parsePgnGames, resultLabel } from '../services/pgn/parse'
import { parseReviewGame } from '../services/review/model'
import { analyzeGame } from '../services/review/cache'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './ImportGame.module.css'

function Preview({ game, index, checked, onSelect }) {
  const m = game.metadata
  return <div className={styles.preview}>
    <label className={styles.select}><input type="checkbox" checked={checked} onChange={onSelect} />
      <strong>{index + 1}. {m.white} vs {m.black}</strong></label>
    <dl className={styles.details}>
      {[
        ['White rating', m.whiteRating ?? '—'], ['Black rating', m.blackRating ?? '—'],
        ['Date', m.date || '—'], ['Result', game.result],
        ['Event', m.event || '—'], ['Opening', m.opening || '—'],
        ['Moves', `${m.moves} (${m.plies} plies)`], ['Status', resultLabel(game.result, game.complete)],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {!game.complete && <p className={styles.warning}>This PGN has no final result marker. Only the available moves will be reviewed.</p>}
  </div>
}
export default function ImportGame() {
  const { games: savedGames, recordGames } = useWorkspace()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [filename, setFilename] = useState('')
  const [parsed, setParsed] = useState([])
  const [selected, setSelected] = useState([])
  const [phase, setPhase] = useState('input')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState({ game: 0, count: 0, total: 0, games: 0 })
  const [saved, setSaved] = useState([])
  const controller = useRef(null)
  const mounted = useRef(false)
  const savedRef = useRef([])
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; controller.current?.abort() }
  }, [])
  function load(text, name = '') {
    setError(''); setParsed([]); setSelected([]); setFilename(name)
    try {
      const games = parsePgnGames(text)
      setInput(text); setParsed(games); setSelected(games.map((_, i) => i)); setPhase('preview')
    } catch (err) { setInput(text); setPhase('input'); setError(err.message) }
  }
  async function readFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    if (!file.name.toLowerCase().endsWith('.pgn')) { setError('Choose a .pgn file.'); return }
    if (file.size > MAX_PGN_BYTES) { setError('PGN exceeds the 5 MB limit.'); return }
    try { load(await file.text(), file.name) }
    catch { setError('The file could not be read. Try selecting it again.') }
  }
  async function analyze() {
    if (!selected.length && !savedRef.current.length) return
    const abort = new AbortController()
    controller.current = abort
    setPhase('analyzing'); setError('')
    try {
      let records = savedRef.current
      if (!records.length) {
        const chosen = selected.map(i => parsed[i])
        const existing = new Map(savedGames.map(g => [g.pgn?.trim(), g]))
        const newGames = []
        for (const item of chosen) {
          if (!existing.has(item.pgn)) {
            existing.set(item.pgn, null)
            newGames.push({ pgn: item.pgn, source: 'import', filename })
          }
        }
        const created = newGames.length ? await recordGames(newGames) : []
        for (const record of created) existing.set(record.pgn, record)
        records = [...new Set(chosen.map(item => existing.get(item.pgn)).filter(Boolean))]
        savedRef.current = records
        if (mounted.current) setSaved(records)
      }
      for (let i = 0; i < records.length; i++) {
        if (abort.signal.aborted) throw new DOMException('Aborted', 'AbortError')
        const model = parseReviewGame(records[i])
        await analyzeGame(model, 10, { signal: abort.signal, onProgress: (count, total) => {
          if (mounted.current) setProgress({ game: i + 1, games: records.length, count, total })
        } })
      }
      if (mounted.current && !abort.signal.aborted) navigate(`/review/${records[0].id}`)
    } catch (err) {
      if (!mounted.current) return
      setPhase(err.name === 'AbortError' ? 'paused' : 'error')
      if (err.name !== 'AbortError') setError(err.message)
    }
  }
  const working = ['analyzing', 'paused', 'error'].includes(phase)
  return <>
    <PageHeading title="Import Game" description="Import a PGN locally and open a full Stockfish Game Review." />
    <div className={styles.page}>
      <Panel className={styles.panel}>
        {!working ? <>
          <h2>Load a PGN</h2>
          <label className={styles.field}>Upload a .pgn file
            <input type="file" accept=".pgn,application/x-chess-pgn" onChange={readFile} />
          </label>
          <p className={styles.muted}>Files stay in this browser. A file may contain multiple games, up to 5 MB.</p>
          <form onSubmit={e => { e.preventDefault(); load(input) }} className={styles.field}>
            <label htmlFor="pgn-text">Or paste PGN text</label>
            <textarea id="pgn-text" value={input} onChange={e => {
              setInput(e.target.value); setParsed([]); setSelected([]); setPhase('input'); setError(''); setFilename('')
            }} placeholder={'[Event "Online Game"]\n[White "Player 1"]\n[Black "Player 2"]\n\n1. e4 e5 2. Nf3 Nc6 1-0'} rows={10} />
            <Button type="submit" secondary disabled={!input.trim()}>Load Game</Button>
          </form>
          {error && <p className={styles.error} role="alert">{error}</p>}
        </> : <>
          <h2>{phase === 'analyzing' ? 'Analyzing imported games' : phase === 'paused' ? 'Analysis paused' : 'Analysis could not finish'}</h2>
          <p className={styles.muted} role="status">{progress.game ? `Game ${progress.game} of ${progress.games} · ${progress.count} of ${progress.total} positions` : 'Saving games locally…'}</p>
          <progress className={styles.progress} max={progress.total || 1} value={progress.count} />
          {error && <p className={styles.error} role="alert">{error}</p>}
          {phase === 'analyzing' ? <Button secondary onClick={() => controller.current?.abort()}>Cancel analysis</Button> :
            <><p className={styles.muted}>Saved games and completed positions remain in Game History.</p>
              <Button onClick={analyze}>Resume analysis</Button>
              <ButtonLink secondary to="/games">Open Game History</ButtonLink>
              {saved.map(record => <Link key={record.id} to={`/review/${record.id}`}>Review {record.metadata.white} vs {record.metadata.black}</Link>)}</>}
        </>}
      </Panel>
      {!working && parsed.length > 0 && <Panel className={styles.panel}>
        <h2>Preview games</h2>
        <p className={styles.muted}>Select the games to save and analyze. Nothing is imported until you confirm.</p>
        {parsed.map((game, i) => <Preview key={i} game={game} index={i} checked={selected.includes(i)}
          onSelect={() => setSelected(list => list.includes(i) ? list.filter(n => n !== i) : [...list, i].sort((a, b) => a - b))} />)}
        <Button disabled={!selected.length} onClick={analyze}>Analyze &amp; Review {selected.length > 1 ? 'Games' : 'Game'}</Button>
      </Panel>}
    </div>
  </>
}
