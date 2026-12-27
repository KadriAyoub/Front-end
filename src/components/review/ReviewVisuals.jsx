import { useMemo } from 'react'
import { classifications } from '../../services/review/classification'
import { formatReviewScore, whiteShare } from '../../services/review/evaluation'
import { graphPoints } from '../../services/review/model'
import styles from './Review.module.css'

export function ClassBadge({ type, name = false }) {
  const item = classifications[type]
  if (!item) return null
  return <span className={styles.badge} style={{ '--badge-color': item.color }} title={item.name} aria-label={item.name}>
    <b>{item.symbol}</b>{name && <span>{item.name}</span>}
  </span>
}
export function EvaluationBar({ score, orientation }) {
  const share = score ? whiteShare(score) * 100 : 50
  return <div className={styles.evalBar} role="img" aria-label={`Evaluation from White’s perspective: ${formatReviewScore(score)}`}>
    <div className={styles.whiteSection} style={{ height: `${share}%`, [orientation === 'white' ? 'bottom' : 'top']: 0 }} />
    <span className={styles.evalNumber} style={{ [orientation === 'white' ? 'bottom' : 'top']: 6, color: share > 0.08 ? '#17202c' : '#f5f7fa' }}>{formatReviewScore(score)}</span>
  </div>
}
export function EvaluationGraph({ positions, moves, cursor, onNavigate }) {
  const points = useMemo(() => graphPoints(positions, moves, whiteShare), [positions, moves])
  const width = 700, height = 160, left = 16, right = 684
  const x = i => left + i / Math.max(1, points.length - 1) * (right - left)
  const y = share => 140 - share * 120
  const line = points.map(p => `${x(p.index)},${y(p.share)}`).join(' ')
  const marked = ['brilliant', 'best', 'inaccuracy', 'mistake', 'miss', 'blunder']
  function click(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const scaled = (event.clientX - box.left) / box.width * width
    onNavigate(Math.max(0, Math.min(points.length - 1, Math.round((scaled - left) / (right - left) * (points.length - 1)))))
  }
  return <section className={styles.card}>
    <div className={styles.cardHeader}><h2>Evaluation graph</h2><span>White advantage ↑</span></div>
    <svg className={styles.graph} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none"
      role="group" aria-label="Interactive evaluation graph" onClick={click}>
      <rect x={left} y="20" width={right - left} height="60" fill="#8bb9f3" opacity=".08" />
      <rect x={left} y="80" width={right - left} height="60" fill="#070b12" opacity=".35" />
      <path d={`M${left} 80H${right}`} stroke="#657790" strokeDasharray="5 5" />
      {points.length > 0 && <polygon points={`${left},80 ${line} ${x(points.length - 1)},80`} fill="#6099e8" opacity=".16" />}
      <polyline points={line} fill="none" stroke="#82b5ff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {points.map(p => <circle key={p.index} cx={x(p.index)} cy={y(p.share)} r={marked.includes(p.type) ? 4 : 2}
        fill={classifications[p.type]?.color || '#82b5ff'} />)}
      {points[cursor] && <><path d={`M${x(cursor)} 12V148`} stroke="#e5efff" strokeDasharray="3 3" />
        <circle cx={x(cursor)} cy={y(points[cursor].share)} r="6" fill="#f3f7ff" stroke="#1a365a" strokeWidth="2" /></>}
    </svg>
    <div className={styles.graphControl}><label htmlFor="review-position">Position {cursor} of {Math.max(0, points.length - 1)}</label>
      <input id="review-position" type="range" min="0" max={Math.max(0, points.length - 1)} value={cursor}
        onChange={e => onNavigate(Number(e.target.value))} /></div>
  </section>
}
export function MoveList({ moves, cursor, onNavigate }) {
  const rows = []
  moves.forEach((move, i) => {
    let row = rows[rows.length - 1]
    if (!row || row.number !== move.number) { row = { number: move.number }; rows.push(row) }
    row[move.mover] = { move, index: i + 1 }
  })
  return <section className={styles.card}>
    <div className={styles.cardHeader}><h2>Move list</h2><span>{moves.length} plies</span></div>
    <div className={styles.moveRows}>
      <button className={styles.startMove} aria-current={cursor === 0 ? 'step' : undefined} onClick={() => onNavigate(0)}>Starting position</button>
      {rows.map(row => <div className={styles.moveRow} key={row.number}><span className={styles.moveNumber}>{row.number}.</span>
        {['w', 'b'].map(side => row[side] ? <button key={side} className={styles.moveButton}
          aria-current={cursor === row[side].index ? 'step' : undefined} onClick={() => onNavigate(row[side].index)}>
          <strong>{row[side].move.san}</strong><ClassBadge type={row[side].move.type} />
        </button> : <span key={side} />)}
      </div>)}
    </div>
  </section>
}
