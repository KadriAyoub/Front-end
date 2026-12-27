import { classifications } from '../../services/review/classification'
import { ClassBadge } from './ReviewVisuals'
import styles from './Review.module.css'

export default function ReviewSummary({ review }) {
  return <section className={styles.card}>
    <div className={styles.cardHeader}><h2>Review summary</h2><span>{review.moves.length} moves analyzed</span></div>
    <div className={styles.accuracyGrid}>{['w', 'b'].map(side => <div className={styles.accuracy} key={side}>
      <span>{side === 'w' ? 'White' : 'Black'} · Chess Academy accuracy</span>
      <strong>{review.stats[side].accuracy === null ? '—' : `${review.stats[side].accuracy}%`}</strong>
    </div>)}</div>
    <div className={styles.statsTable}>
      <div className={styles.statRow}><strong>Classification</strong><strong>White</strong><strong>Black</strong></div>
      {Object.keys(classifications).map(type => <div className={styles.statRow} key={type}><ClassBadge type={type} name />
        <span>{review.stats.w.counts[type]}</span><span>{review.stats.b.counts[type]}</span></div>)}
    </div>
    <h3 className={styles.subheading}>Game phases</h3>
    <div className={styles.phaseGrid}>{Object.entries(review.phases).map(([phase, stats]) => <div className={styles.phase} key={phase}>
      <strong>{phase}</strong>
      {['w', 'b'].map(side => <div key={side}>{side === 'w' ? 'White' : 'Black'} · {stats[side].accuracy === null ? '—' : `${stats[side].accuracy}%`} ({stats[side].count})</div>)}
      <details><summary>Classification counts</summary>{Object.keys(classifications).filter(t => stats.w.counts[t] || stats.b.counts[t]).map(t =>
        <div className={styles.phaseCount} key={t}><ClassBadge type={t} name /><span>{stats.w.counts[t]} / {stats.b.counts[t]}</span></div>)}</details>
    </div>)}</div>
    <p className={styles.note}>Accuracy is a Chess Academy estimate based on engine evaluation loss. Phase counts show White and Black respectively.</p>
  </section>
}
