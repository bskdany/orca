import type { WorkspaceStatusDefinition } from '../../worktree/types'

export const DEFAULT_STATUS_VISUALS: Record<string, { color: string; icon: string }> = {
  todo: { color: 'neutral', icon: 'circle' },
  'in-progress': { color: 'zinc', icon: 'circle-dashed' },
  'in-review': { color: 'rose', icon: 'circle-alert' },
  completed: { color: 'emerald', icon: 'circle-check' }
}

export const DEFAULT_WORKSPACE_STATUSES = [
  { id: 'todo', label: 'Todo', color: 'neutral', icon: 'circle' },
  { id: 'in-progress', label: 'Working', color: 'zinc', icon: 'circle-dashed' },
  { id: 'in-review', label: 'Blocked', color: 'rose', icon: 'circle-alert' },
  { id: 'completed', label: 'Ready', color: 'emerald', icon: 'circle-check' }
] as const satisfies readonly WorkspaceStatusDefinition[]
