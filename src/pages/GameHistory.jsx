import { ArrowRight, Flag } from 'lucide-react'
import { ButtonLink, PageHeading, Panel } from '../components/common/Ui'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Dashboard.module.css'

export default function GameHistory() {
  const { games } = useWorkspace()
  return <>
    <PageHeading title="Game history" description="Review your saved practice games." />
    <Panel className={styles.recentPanel}>
      {games.length ? games.map(game => <div className={styles.gameRow} key={game.id}>
        <Flag size={17} /><strong>{game.status}</strong><span>{new Date(game.date).toLocaleDateString()}</span>
        <ButtonLink secondary to={`/review/${game.id}`}>Review <ArrowRight size={15} /></ButtonLink>
      </div>) : <p>No games recorded yet. Finish a practice game to review it here.</p>}
    </Panel>
    <div style={{ marginTop: 16 }}><ButtonLink to="/play">Play a game</ButtonLink></div>
  </>
}
