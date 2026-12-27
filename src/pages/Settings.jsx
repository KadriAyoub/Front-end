import { PageHeading, Panel } from '../components/common/Ui'
import { useWorkspace } from '../services/storage/useWorkspace'
import styles from './Pages.module.css'

export default function Settings() {
  const { settings, updateSettings } = useWorkspace()
  return <>
    <PageHeading title="Settings" description="Customize your local chess workspace." />
    <Panel>
      <h2 className={styles.panelTitle}>Board preferences</h2>
      <label className={styles.settingsRow}><span>Board theme</span><select className={styles.input} value={settings.board} onChange={e => updateSettings({ board: e.target.value })}><option value="blue">Academy blue</option><option value="wood">Wood</option></select></label>
      <label className={styles.settingsRow}><span>Piece theme</span><select className={styles.input} value={settings.pieces} onChange={e => updateSettings({ pieces: e.target.value })}><option value="classic">Classic</option><option value="contrast">High contrast</option></select></label>
      <h2 className={styles.panelTitle} style={{ marginTop: 24 }}>Interface preferences</h2>
      <label className={styles.settingsRow}><span>Move sounds</span><input type="checkbox" checked={settings.sound} onChange={e => updateSettings({ sound: e.target.checked })} /></label>
      <label className={styles.settingsRow}><span>Compact spacing</span><input type="checkbox" checked={settings.compact} onChange={e => updateSettings({ compact: e.target.checked })} /></label>
    </Panel>
  </>
}
