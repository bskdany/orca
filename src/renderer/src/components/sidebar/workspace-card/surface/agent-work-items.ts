import type { AgentChildWorkView } from '../../../../../../shared/agent-status/child-work/agent-status-child-work-view'

export type PullRequestState = 'open' | 'merged' | 'closed'

/** One line under an agent's row: what it asks, the PRs it made, and its one long-running helper. */
export type AgentWorkItem =
  | { kind: 'question'; id: string; text: string }
  | {
      kind: 'pr'
      id: string
      number: number
      title?: string
      state: PullRequestState
      acknowledged: boolean
    }
  | { kind: 'now'; id: string; title: string; startedAt: number }

export type AgentRowDot = 'question' | 'question-working' | 'working' | 'done' | 'inactive'

export const NOW_LINE_MIN_MS = 5 * 60_000
export const VISIBLE_WORK_LINES = 4

export function isFinishedWorkItem(item: AgentWorkItem): boolean {
  return item.kind === 'pr' && item.state !== 'open'
}

function isAcknowledged(item: AgentWorkItem): boolean {
  return item.kind === 'pr' && item.acknowledged
}

export function isAgentWorking(activity: string): boolean {
  return activity === 'working' || activity === 'monitoring'
}

export function agentRowDot(
  workspaceStatus: string | undefined,
  activity: string,
  items: readonly AgentWorkItem[]
): AgentRowDot {
  const working = isAgentWorking(activity)
  if (workspaceStatus === 'in-review' || items.some((item) => item.kind === 'question')) {
    return working ? 'question-working' : 'question'
  }
  if (working) {
    return 'working'
  }
  const unacknowledgedFinished = items.some(
    (item) => isFinishedWorkItem(item) && !isAcknowledged(item)
  )
  return unacknowledgedFinished || (workspaceStatus === 'completed' && items.length === 0)
    ? 'done'
    : 'inactive'
}

export type AgentPullRequest = {
  url: string
  number: number
  title?: string
  state: PullRequestState
}

export function buildAgentWorkItems(input: {
  workspaceStatus: string | undefined
  comment: string | undefined
  pullRequests: readonly AgentPullRequest[]
  acknowledged: ReadonlySet<string>
  now: { title: string; startedAt: number } | null
}): AgentWorkItem[] {
  const question: AgentWorkItem[] =
    input.workspaceStatus === 'in-review'
      ? [{ kind: 'question', id: 'question', text: input.comment?.trim() || 'Needs you' }]
      : []
  const prs = input.pullRequests.map((pr): AgentWorkItem => ({
    kind: 'pr',
    id: pr.url,
    number: pr.number,
    title: pr.title,
    state: pr.state,
    acknowledged: pr.state !== 'open' && input.acknowledged.has(pr.url)
  }))
  const now: AgentWorkItem[] = input.now ? [{ kind: 'now', id: 'now', ...input.now }] : []
  const rank = (item: AgentWorkItem): number =>
    item.kind === 'question'
      ? 0
      : item.kind === 'now'
        ? 3
        : item.state === 'open'
          ? 1
          : item.acknowledged
            ? 4
            : 2
  return [...question, ...prs, ...now]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .map(({ item }) => item)
}

export function splitWorkLines(items: readonly AgentWorkItem[]): {
  visible: AgentWorkItem[]
  more: AgentWorkItem[]
  acknowledged: AgentWorkItem[]
} {
  const live = items.filter((item) => !isAcknowledged(item))
  return {
    visible: live.slice(0, VISIBLE_WORK_LINES),
    more: live.slice(VISIBLE_WORK_LINES),
    acknowledged: items.filter(isAcknowledged)
  }
}

/** The longest-running live subagent or workflow, once it has run five minutes. */
export function longestRunningChild(
  children: readonly AgentChildWorkView[],
  now: number
): { title: string; startedAt: number } | null {
  let oldest: AgentChildWorkView | null = null
  for (const child of children) {
    const live =
      (child.kind === 'agent' || child.kind === 'workflow') &&
      child.membership === 'live' &&
      (child.state === 'working' || child.state === 'monitoring' || child.state === 'waiting')
    if (
      live &&
      now - child.firstObservedAt >= NOW_LINE_MIN_MS &&
      (!oldest || child.firstObservedAt < oldest.firstObservedAt)
    ) {
      oldest = child
    }
  }
  return oldest
    ? {
        title: oldest.name || oldest.description || oldest.agentType || oldest.kind,
        startedAt: oldest.firstObservedAt
      }
    : null
}
