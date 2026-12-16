import { useMemo } from 'react'
import type { Worktree } from '../../../../shared/worktree/types'

/** A bot's workspaces, newest created first; the order never moves with activity (Orca Agents). */
export function useBotWorkspaceOrder(worktrees: readonly Worktree[]): Worktree[] {
  return useMemo(
    () => [...worktrees].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [worktrees]
  )
}
