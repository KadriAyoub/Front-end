import { useCallback, useEffect, useRef, useState } from 'react'
import { initialWorkspace, loadWorkspace, updateWorkspace } from './store'
import { WorkspaceContext } from './workspaceStateContext'
import { createGameRecord } from './gameRecords'

export function WorkspaceProvider({ children }) {
  const [workspace, setWorkspace] = useState(initialWorkspace)
  const [ready, setReady] = useState(false)
  const [storageError, setStorageError] = useState('')
  const persistent = useRef(true)
  const channel = useRef(null)
  const queue = useRef(Promise.resolve())

  useEffect(() => {
    let active = true
    function fail() {
      persistent.current = false
      if (active) setStorageError('Local storage is unavailable. Changes will last for this session.')
    }
    function refresh() {
      queue.current = queue.current.then(async () => {
        if (!active || !persistent.current) return
        try {
          const data = await loadWorkspace()
          if (active) { setWorkspace(data); setReady(true) }
        } catch {
          fail()
          if (active) setReady(true)
        }
      })
    }
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel.current = new BroadcastChannel('chess-academy-workspace')
        channel.current.onmessage = refresh
      } catch { /* Focus refresh still works when channels are unavailable. */ }
    }
    window.addEventListener('focus', refresh)
    refresh()
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
      channel.current?.close()
      channel.current = null
    }
  }, [])

  const mutate = useCallback((update, requirePersistence = false) => {
    queue.current = queue.current.then(async () => {
      if (persistent.current) {
        try {
          const next = await updateWorkspace(update)
          setWorkspace(next)
          try { channel.current?.postMessage('updated') } catch { /* Other tabs refresh on focus. */ }
          return true
        } catch {
          persistent.current = false
          setStorageError('Could not save locally. Changes will last for this session.')
        }
      }
      if (!requirePersistence) setWorkspace(update)
      return false
    })
    return queue.current
  }, [])

  function completeLesson(id) {
    mutate(w => w.lessons.includes(id) ? w : { ...w, lessons: [...w.lessons, id] })
  }
  function recordAttempt(attempt) {
    const date = new Date().toISOString()
    mutate(w => ({ ...w, attempts: [...w.attempts, { ...attempt, date }] }))
  }
  const recordGames = useCallback(async games => {
    const records = games.map(game => createGameRecord(game))
    const persisted = await mutate(w => ({ ...w, games: [...records, ...w.games] }), games.some(g => g.source === 'import'))
    if (!persisted && games.some(g => g.source === 'import')) throw new Error('Local storage is unavailable. Imported games could not be saved.')
    return records
  }, [mutate])
  const recordGame = useCallback(async game => (await recordGames([game]))[0].id, [recordGames])
  function updateSettings(settings) {
    mutate(w => ({ ...w, settings: { ...w.settings, ...settings } }))
  }
  return <WorkspaceContext.Provider value={{ ...workspace, ready, completeLesson, recordAttempt, recordGame, recordGames, updateSettings }}>
    {storageError && <div role="alert" style={{ padding: '10px 16px', background: '#47331d', color: '#ffdf9b' }}>{storageError}</div>}
    {ready ? children : <div role="status" style={{ padding: 32 }}>Loading workspace…</div>}
  </WorkspaceContext.Provider>
}
