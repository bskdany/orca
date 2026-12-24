import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useNow } from '@/lib/window-activity/use-now'
import { loadGitHubLinkPreview } from '@/components/native-chat/links/previews/native-chat-github-link-preview'
import { getReadonlyWorkspaceAttachments } from '../../../../../../shared/workspace-attachments/workspace-attachments'
import { parseGitHubIssueOrPRLink } from '../../../../../../shared/github/repositories/links'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { useWorktreeAgentRows } from '../activity/useWorktreeAgentRows'
import {
  buildAgentWorkItems,
  isAgentWorking,
  longestRunningChild,
  type AgentPullRequest,
  type AgentWorkItem,
  type PullRequestState
} from './agent-work-items'

const ACKNOWLEDGED_KEY = 'orca.agentWork.acknowledged'
const OPEN_PR_REFRESH_MS = 5 * 60_000

type Store<T> = {
  read: () => T
  write: (next: T) => void
  subscribe: (fn: () => void) => () => void
}

function createStore<T>(initial: () => T, persist: (next: T) => void = () => {}): Store<T> {
  let value: T | undefined
  const listeners = new Set<() => void>()
  return {
    read: () => (value ??= initial()),
    write: (next) => {
      value = next
      persist(next)
      listeners.forEach((fn) => fn())
    },
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    }
  }
}

type Acknowledged = Record<string, readonly string[]>

const acknowledgedStore = createStore<Acknowledged>(
  () => {
    try {
      return JSON.parse(window.localStorage.getItem(ACKNOWLEDGED_KEY) ?? '{}') as Acknowledged
    } catch {
      return {}
    }
  },
  (next) => window.localStorage.setItem(ACKNOWLEDGED_KEY, JSON.stringify(next))
)

export function acknowledgeWorkItems(worktreeId: string, itemIds: readonly string[]): void {
  const current = acknowledgedStore.read()
  const ids = new Set([...(current[worktreeId] ?? []), ...itemIds])
  acknowledgedStore.write({ ...current, [worktreeId]: [...ids] })
}

export type PullRequestDetails = {
  state: PullRequestState
  title?: string
  readAt: number
}

const pullRequestStore = createStore<Record<string, PullRequestDetails>>(() => ({}))

export function rememberPullRequest(url: string, details: PullRequestDetails): void {
  pullRequestStore.write({ ...pullRequestStore.read(), [url]: details })
}

function linkedPullRequests(worktree: Worktree): { url: string; number: number }[] {
  return getReadonlyWorkspaceAttachments(worktree).flatMap((item) =>
    item.provider === 'github' && item.type === 'pr' && item.url
      ? [{ url: item.url, number: item.number }]
      : []
  )
}

/** Reads each linked PR's state through the same preview lookup chat cards use; open ones reread. */
export function usePullRequestStateLoader(worktree: Worktree, repo: Repo | undefined): void {
  const now = useNow(OPEN_PR_REFRESH_MS)
  const urls = linkedPullRequests(worktree)
    .map((pr) => pr.url)
    .join('\n')
  useEffect(() => {
    if (!repo) {
      return
    }
    const known = pullRequestStore.read()
    for (const url of urls.split('\n').filter(Boolean)) {
      const held = known[url]
      const link = parseGitHubIssueOrPRLink(url)
      if (!link || (held && (held.state !== 'open' || now - held.readAt < OPEN_PR_REFRESH_MS))) {
        continue
      }
      void loadGitHubLinkPreview(repo, link).then((item) => {
        if (item) {
          rememberPullRequest(url, {
            state: item.state === 'merged' ? 'merged' : item.state === 'closed' ? 'closed' : 'open',
            title: item.title,
            readAt: Date.now()
          })
        }
      })
    }
  }, [repo, urls, now])
}

export function useAgentWorkItems(worktree: Worktree): AgentWorkItem[] {
  const acknowledged = useSyncExternalStore(acknowledgedStore.subscribe, acknowledgedStore.read)
  const pullRequests = useSyncExternalStore(pullRequestStore.subscribe, pullRequestStore.read)
  const rows = useWorktreeAgentRows(worktree.id)
  const clock = useNow(60_000)
  return useMemo(() => {
    const children = rows.flatMap((row) =>
      row.rowSource !== 'subagent' && isAgentWorking(row.state) ? (row.entry.children ?? []) : []
    )
    return buildAgentWorkItems({
      workspaceStatus: worktree.workspaceStatus,
      comment: worktree.comment,
      pullRequests: linkedPullRequests(worktree).map((pr): AgentPullRequest => ({
        ...pr,
        state: pullRequests[pr.url]?.state ?? 'open',
        title: pullRequests[pr.url]?.title
      })),
      acknowledged: new Set(acknowledged[worktree.id] ?? []),
      now: longestRunningChild(children, clock)
    })
  }, [worktree, rows, acknowledged, pullRequests, clock])
}
