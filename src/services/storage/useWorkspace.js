import { useContext } from 'react'
import { WorkspaceContext } from './workspaceStateContext'

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext)
  if (!workspace) throw new Error('useWorkspace requires WorkspaceProvider.')
  return workspace
}
