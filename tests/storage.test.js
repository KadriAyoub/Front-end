import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { loadWorkspace, updateWorkspace } from '../src/services/storage/store'

describe('IndexedDB workspace', () => {
  it('loads defaults and persists settings and lesson completion', async () => {
    const initial = await loadWorkspace()
    expect(initial.lessons).toEqual([])
    await updateWorkspace(w => ({ ...w, lessons: ['opening:0'], settings: { ...w.settings, board: 'wood' } }))
    const saved = await loadWorkspace()
    expect(saved.lessons).toEqual(['opening:0'])
    expect(saved.settings.board).toBe('wood')
  })
  it('serializes concurrent read-modify-write transactions', async () => {
    await Promise.all([
      updateWorkspace(w => ({ ...w, lessons: [...w.lessons, 'opening:1'] })),
      updateWorkspace(w => ({ ...w, lessons: [...w.lessons, 'opening:2'] })),
    ])
    expect((await loadWorkspace()).lessons).toEqual(['opening:0', 'opening:1', 'opening:2'])
  })
})
