import { openDB } from 'idb'

export const defaultSettings = { board: 'blue', pieces: 'classic', sound: false, compact: false }
export const initialWorkspace = { lessons: [], attempts: [], games: [], settings: defaultSettings }
let database
export function getDatabase() {
  if (!database) {
    database = openDB('chess-academy', 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) db.createObjectStore('workspace')
        if (oldVersion < 2) db.createObjectStore('reviews')
      },
      blocking() { database?.then(db => db.close()); database = undefined },
    }).catch(error => { database = undefined; throw error })
  }
  return database
}
function normalizeWorkspace(saved) {
  return {
    lessons: Array.isArray(saved?.lessons) ? saved.lessons : [],
    attempts: Array.isArray(saved?.attempts) ? saved.attempts : [],
    games: Array.isArray(saved?.games) ? saved.games : [],
    settings: { ...defaultSettings, ...saved?.settings },
  }
}
export async function loadWorkspace() {
  const db = await getDatabase()
  const workspace = normalizeWorkspace(await db.get('workspace', 'personal'))
  if (workspace.games.some(game => !game.id)) {
    return updateWorkspace(current => ({
      ...current,
      games: current.games.map(game => game.id ? game : { ...game, id: crypto.randomUUID() }),
    }))
  }
  return workspace
}

// Read and write in one transaction so separate tabs cannot overwrite each other's changes.
export async function updateWorkspace(update) {
  const db = await getDatabase()
  const transaction = db.transaction('workspace', 'readwrite')
  const current = normalizeWorkspace(await transaction.store.get('personal'))
  const next = update(current)
  await transaction.store.put(next, 'personal')
  await transaction.done
  return next
}
