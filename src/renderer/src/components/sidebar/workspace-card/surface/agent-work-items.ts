import { createContext, useContext } from 'react'

/** One thing an agent owes or made; later fed from orcad linkedItems and child work. */
export type AgentWorkItem = { id: string; at: number; acknowledged?: boolean } & (
  | { kind: 'question'; text: string }
  | { kind: 'pr'; number: number; title: string; state: 'open' | 'merged' | 'closed' }
  | { kind: 'subagent'; title: string; state: 'running' | 'finished' }
)

export type AgentRowDot = 'question' | 'question-working' | 'working' | 'done' | 'inactive'

export function isFinishedWorkItem(item: AgentWorkItem): boolean {
  return item.kind === 'pr'
    ? item.state !== 'open'
    : item.kind === 'subagent' && item.state === 'finished'
}

export function agentRowDot(
  workspaceStatus: string | undefined,
  activity: string,
  items: readonly AgentWorkItem[]
): AgentRowDot {
  const working = activity === 'working' || activity === 'monitoring'
  if (workspaceStatus === 'in-review' || items.some((item) => item.kind === 'question')) {
    return working ? 'question-working' : 'question'
  }
  if (working) {
    return 'working'
  }
  const unacknowledgedFinished = items.some(
    (item) => isFinishedWorkItem(item) && !item.acknowledged
  )
  return unacknowledgedFinished || (workspaceStatus === 'completed' && items.length === 0)
    ? 'done'
    : 'inactive'
}

export function orderWorkItems(items: readonly AgentWorkItem[]): AgentWorkItem[] {
  return [...items].sort(
    (a, b) => Number(b.kind === 'question') - Number(a.kind === 'question') || b.at - a.at
  )
}

export type AgentWorkItemsSource = {
  itemsByWorktree: Record<string, readonly AgentWorkItem[]>
  acknowledge: (worktreeId: string, itemId: string) => void
}

export const AgentWorkItemsContext = createContext<AgentWorkItemsSource>({
  itemsByWorktree: {},
  acknowledge: () => {}
})

const NO_ITEMS: readonly AgentWorkItem[] = []

export function useAgentWorkItems(worktreeId: string): readonly AgentWorkItem[] {
  return useContext(AgentWorkItemsContext).itemsByWorktree[worktreeId] ?? NO_ITEMS
}
