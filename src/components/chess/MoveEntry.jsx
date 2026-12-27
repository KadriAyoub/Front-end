import { useState } from 'react'
import { Button } from '../common/Ui'
import styles from '../../pages/Pages.module.css'

export default function MoveEntry({ onMove, disabled = false, reportRejected = true }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    const text = value.trim()
    const coordinate = text.match(/^([a-h][1-8])\s*[- ]?\s*([a-h][1-8])([qrbn])?$/i)
    const ok = coordinate ? onMove(coordinate[1].toLowerCase(), coordinate[2].toLowerCase(), coordinate[3]?.toLowerCase() || 'q') : false
    if (ok) { setValue(''); setError('') }
    else if (!coordinate || reportRejected) setError('Enter a legal coordinate move, such as e2e4.')
    else setError('')
  }
  return <form onSubmit={submit} className={styles.moveEntry}>
    <label htmlFor="coordinate-move">Enter a move</label>
    <div><input id="coordinate-move" value={value} onChange={e => { setValue(e.target.value); setError('') }} placeholder="e2e4" disabled={disabled} />
      <Button type="submit" secondary disabled={disabled}>Move</Button></div>
    {error && <small role="alert">{error}</small>}
  </form>
}
