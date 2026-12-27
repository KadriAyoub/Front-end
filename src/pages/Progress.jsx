import { BarChart3 } from 'lucide-react'
import { ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import { courses, lessonCount } from '../data/courses'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Pages.module.css'

export default function Progress() {
  const { lessons, attempts, games } = useWorkspace()
  const accuracy = attempts.length ? Math.round(attempts.filter(a => a.correct).length / attempts.length * 100) : 0
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date()
    date.setDate(date.getDate() - 6 + i)
    return { date, count: attempts.filter(a => new Date(a.date).toDateString() === date.toDateString()).length + games.filter(g => new Date(g.date).toDateString() === date.toDateString()).length }
  })
  const max = Math.max(1, ...days.map(d => d.count))
  return <>
    <PageHeading title="Learning progress" description="Your activity and achievements, saved on this device." />
    <div className={styles.grid}>
      {[['Lessons completed', `${lessons.length}/${lessonCount}`], ['Puzzle accuracy', `${accuracy}%`], ['Games played', games.length]].map(([label, value]) =>
        <Panel key={label}><div className={styles.stat}>{value}</div><p className={styles.statLabel}>{label}</p></Panel>)}
    </div>
    <div className={styles.stack} style={{ marginTop: 20 }}>
      <Panel><h2 className={styles.panelTitle}><BarChart3 size={19} /> Activity · Last 7 days</h2>
        <svg viewBox="0 0 420 150" className={styles.chart} role="img" aria-label="Daily puzzle attempts and completed games">
          {days.map(({ date, count }, i) => <g key={i}>
            <rect x={i * 60 + 12} y={116 - count / max * 95} width="36" height={Math.max(2, count / max * 95)} rx="5" fill="#4b8df8" />
            <text x={i * 60 + 30} y="140" textAnchor="middle" fill="#9aa9be" fontSize="11">{date.toLocaleDateString('en', { weekday: 'short' })}</text>
          </g>)}
        </svg>
        <p className={styles.muted}>Puzzle attempts and finished games per day.</p>
      </Panel>
      <Panel className={styles.stack}><h2 className={styles.panelTitle}>Course progress</h2>
        {courses.map(c => {
          const count = c.lessons.filter((_, i) => lessons.includes(`${c.id}:${i}`)).length
          return <div className={styles.stack} key={c.id} style={{ gap: 6 }}><strong>{c.title}</strong>
            <div className={styles.track}><div className={styles.fill} style={{ width: `${count / c.lessons.length * 100}%` }} /></div>
            <p className={styles.muted}>{count} of {c.lessons.length} lessons</p></div>
        })}
        <ButtonLink secondary to="/learn">Browse courses</ButtonLink>
      </Panel>
    </div>
  </>
}
