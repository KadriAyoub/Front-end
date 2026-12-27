import { useEffect, useRef, useState } from 'react'
import { MessageCircle, Send } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import { Button, ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import ChessBoard from '../components/chess/ChessBoard'
import { START_FEN } from '../services/chess/history'
import { askTeacher, localTeacher, teacherStatus } from '../services/ai/teacher'
import styles from './Pages.module.css'

export default function Teacher() {
  const [params] = useSearchParams()
  let fen = params.get('fen') || START_FEN
  try { fen = new Chess(fen).fen() } catch { fen = START_FEN }
  const [configured, setConfigured] = useState(null)
  const [offline, setOffline] = useState(false)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState(() => (params.get('question') || '').slice(0, 1000))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  const chat = useRef(null)
  useEffect(() => {
    let active = true
    teacherStatus().then(s => { if (active) setConfigured(s.configured) }).catch(() => { if (active) { setConfigured(false); setOffline(true) } })
    return () => { active = false; request.current?.abort() }
  }, [])
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight
  }, [messages, busy])
  async function send(text) {
    const q = text.trim()
    if (!q || busy) return
    const previous = messages
    setMessages(m => [...m, { role: 'user', content: q }])
    setQuestion(''); setError(''); setBusy(true)
    const controller = new AbortController()
    request.current = controller
    try {
      const answer = configured ? await askTeacher(fen, q, previous, controller.signal) : localTeacher(fen, q)
      setMessages(m => [...m, { role: 'assistant', content: answer }])
    } catch (err) { if (err.name !== 'AbortError') setError(err.message) }
    finally { setBusy(false) }
  }
  return <>
    <PageHeading title="AI chess teacher" description="Explore the ideas behind the current position." />
    <div className={styles.split}>
      <Panel className={styles.stack}>
        <div ref={chat} className={styles.chat} role="log" aria-live="polite">
          <div className={styles.message}><MessageCircle size={17} /> Ask me for a hint, a move explanation, or a chess concept.</div>
          {messages.map((m, i) => <div key={i} className={`${styles.message} ${m.role === 'user' ? styles.userMessage : ''}`}>{m.content}</div>)}
          {busy && <div className={styles.message}>Analyzing the position…</div>}
        </div>
        {configured === false && <p className={styles.muted}>{offline
          ? 'Teacher server is offline. Local guidance is active.'
          : 'Local guidance is active. Set OPENAI_API_KEY on the server for AI explanations.'}</p>}
        <div className={styles.toolbar}>{['Give me a hint', 'Explain this position'].map(q => <Button key={q} secondary disabled={busy} onClick={() => send(q)}>{q}</Button>)}</div>
        <form className={styles.chatForm} onSubmit={e => { e.preventDefault(); send(question) }}>
          <input aria-label="Question for the teacher" placeholder="Ask a chess question…" maxLength={1000} value={question} onChange={e => setQuestion(e.target.value)} />
          <Button type="submit" disabled={busy || !question.trim()}><Send size={16} /> Send</Button>
        </form>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </Panel>
      <Panel className={styles.stack}><h2 className={styles.panelTitle}>Current position</h2><ChessBoard position={fen} />
        <ButtonLink secondary to={`/analysis?fen=${encodeURIComponent(fen)}`}>Open analysis</ButtonLink>
      </Panel>
    </div>
  </>
}
