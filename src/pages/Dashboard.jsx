import { ArrowRight, BookOpen, FileUp, ChevronRight, Flag, GraduationCap, MessageCircle, Play, ScanSearch, Target, Trophy, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ButtonLink, Panel, PageHeading, SectionHeading } from '../components/common/Ui'
import ChessBoard from '../components/chess/ChessBoard'
import { courses, lessonCount } from '../data/courses'
import { dailyPuzzle } from '../data/puzzles'
import { gameDisplayName } from '../services/storage/gameRecords'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Dashboard.module.css'

const actions = [
  { title: 'Play a game', description: 'Practice against the engine', icon: Play, path: '/play', color: 'blue' },
  { title: 'Import Game', description: 'Review a PGN file or text', icon: FileUp, path: '/import', color: 'teal' },
  { title: 'Analyze a position', description: 'Explore moves and ideas', icon: ScanSearch, path: '/analysis', color: 'purple' },
  { title: 'Explore courses', description: 'Browse learning paths', icon: GraduationCap, path: '/learn', color: 'gold' },
  { title: 'Ask the teacher', description: 'Get a chess explanation', icon: MessageCircle, path: '/teacher', color: 'teal' },
]
function nextLesson(completed) {
  for (const course of courses) {
    const index = course.lessons.findIndex((_, i) => !completed.includes(`${course.id}:${i}`))
    if (index !== -1) return { course, index }
  }
  return { course: courses[0], index: 0 }
}
export default function Dashboard() {
  const { lessons, attempts, games } = useWorkspace()
  const { course, index } = nextLesson(lessons)
  const puzzle = dailyPuzzle()
  const percent = Math.round(lessons.length / lessonCount * 100)
  const todaySolved = attempts.some(a => a.id === puzzle.id && a.correct && new Date(a.date).toDateString() === new Date().toDateString())
  return <>
    <PageHeading title="Welcome back, player" description="Your personal chess learning workspace." />
    <section className={styles.hero}>
      <div className={styles.heroArt} aria-hidden="true" />
      <div className={styles.heroContent}>
        <div className={styles.eyebrow}><BookOpen size={15} /> Continue learning</div>
        <h2>{course.title}</h2>
        <p>{course.description}</p>
        <div className={styles.heroFooter}>
          <ButtonLink to={`/learn/${course.id}/${index}`}>{lessons.length === lessonCount ? 'Review lesson' : 'Continue lesson'} <ArrowRight size={17} /></ButtonLink>
          <span>{course.level} <i /> Lesson {index + 1} of {course.lessons.length}</span>
        </div>
      </div>
    </section>
    <div className={styles.featureGrid}>
      <Panel className={styles.challenge}>
        <div className={styles.challengeContent}>
          <div className={styles.cardLabel}><span className={styles.goldIcon}><Zap size={17} /></span> Daily challenge</div>
          <h3>{puzzle.title}</h3>
          <p>White to move. Find the checkmate in one.</p>
          <Link className={styles.textLink} to="/puzzles">{todaySolved ? 'Review challenge' : 'Solve puzzle'} <ArrowRight size={16} /></Link>
        </div>
        <div className={styles.miniBoard}><ChessBoard position={puzzle.fen} mini /></div>
      </Panel>
      <Panel className={styles.progress}>
        <div className={styles.cardLabel}><span className={styles.blueIcon}><Target size={17} /></span> Learning progress</div>
        <div className={styles.progressBody}>
          <div className={styles.ring}>
            <svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="29" className={styles.ringTrack} /><circle cx="36" cy="36" r="29" className={styles.ringFill} strokeDasharray={`${percent * 1.822} 182.2`} /></svg>
            <strong>{percent}%</strong>
          </div>
          <div><h3>Course completion</h3><p>{lessons.length} of {lessonCount} lessons completed</p></div>
        </div>
        <Link className={styles.textLink} to="/progress">View progress <ArrowRight size={16} /></Link>
      </Panel>
    </div>
    <section className={styles.actions}>
      <SectionHeading title="Quick actions" />
      <div className={styles.actionGrid}>{actions.map(({ title, description, icon: Icon, path, color }) =>
        <Link key={path} to={path} className={styles.actionCard}>
          <span className={`${styles.actionIcon} ${styles[color]}`}><Icon size={21} /></span>
          <ChevronRight className={styles.chevron} size={16} />
          <strong>{title}</strong><small>{description}</small>
        </Link>
      )}</div>
    </section>
    <section className={styles.recent}>
      <SectionHeading title="Recent games" action={<Link className={styles.textLink} to="/games">Game history <ArrowRight size={16} /></Link>} />
      <Panel className={styles.recentPanel}>
        {games.length ? games.slice(0, 3).map((game, i) => <div className={styles.gameRow} key={`${game.date}:${i}`}><Flag size={17} /><strong>{gameDisplayName(game)} {game.source === 'import' && <small>· Imported</small>}</strong><span>{new Date(game.date).toLocaleDateString()}</span>
            <Link className={styles.textLink} to={`/review/${game.id}`}>Review <ArrowRight size={15} /></Link></div>)
          : <div className={styles.emptyGames}><span><Trophy size={21} /></span><div><strong>No games recorded yet</strong><p>Finish a practice game to see it here.</p></div></div>}
      </Panel>
    </section>
  </>
}
