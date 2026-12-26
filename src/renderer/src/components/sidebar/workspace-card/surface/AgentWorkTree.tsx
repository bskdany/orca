import React, { useEffect, useSyncExternalStore } from 'react'
import { GitPullRequest } from 'lucide-react'
import { getReviewStateIcon } from '@/components/github/review-state-presentation'
import { useNow } from '@/lib/window-activity/use-now'
import { loadGitHubLinkPreview } from '@/components/native-chat/links/previews/native-chat-github-link-preview'
import { BotFoldChevron } from '@/components/bots/BotFoldChevron'
import { appStoreActions } from '@/store/actions'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { STATE_TEXT_TONE } from '@/components/native-chat/tools/pull-requests/NativeChatOpenedPullRequestCard'
import { getReadonlyWorkspaceAttachments } from '../../../../../../shared/workspace-attachments/workspace-attachments'
import { parseGitHubIssueOrPRLink } from '../../../../../../shared/github/repositories/links'
import { getOpenPullRequestsGroupKey } from '../../../../../../shared/sidebar-list/sections/group-keys'
import type { GitHubWorkItem } from '../../../../../../shared/github/work-items/work-item-types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'

type PullRequestState = GitHubWorkItem['state']
type PullRequestDetails = { state: PullRequestState; title: string; readAt: number }
const OPEN_PR_REFRESH_MS = 5 * 60_000

let pullRequests: Record<string, PullRequestDetails> = {}
const listeners = new Set<() => void>()
const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const read = (): Record<string, PullRequestDetails> => pullRequests

function remember(url: string, details: PullRequestDetails): void {
  pullRequests = { ...pullRequests, [url]: details }
  listeners.forEach((fn) => fn())
}

function linkedPullRequests(worktree: Worktree): { url: string; number: number }[] {
  return getReadonlyWorkspaceAttachments(worktree).flatMap((item) =>
    item.provider === 'github' && item.type === 'pr' && item.url
      ? [{ url: item.url, number: item.number }]
      : []
  )
}

function usePullRequestStates(worktree: Worktree, repo: Repo | undefined): void {
  const now = useNow(OPEN_PR_REFRESH_MS)
  const urls = linkedPullRequests(worktree)
    .map((pr) => pr.url)
    .join('\n')
  useEffect(() => {
    if (!repo) {
      return
    }
    for (const url of urls.split('\n').filter(Boolean)) {
      const held = pullRequests[url]
      const link = parseGitHubIssueOrPRLink(url)
      const settled = held && held.state !== 'open' && held.state !== 'draft'
      if (!link || settled || (held && now - held.readAt < OPEN_PR_REFRESH_MS)) {
        continue
      }
      void loadGitHubLinkPreview(repo, link).then((item) => {
        if (item) {
          remember(url, { state: item.state, title: item.title, readAt: Date.now() })
        }
      })
    }
  }, [repo, urls, now])
}

/** Every PR the agent made, under its row, with its GitHub state. */
export function AgentWorkTree({
  worktree,
  repo,
  style
}: {
  worktree: Worktree
  repo: Repo | undefined
  style?: React.CSSProperties
}): React.JSX.Element | null {
  const t = useTranslate()
  const groupKey = getOpenPullRequestsGroupKey(worktree)
  const open = useAppStoreKey('collapsedGroups', (groups) => groups.has(groupKey))
  usePullRequestStates(worktree, open ? repo : undefined)
  const details = useSyncExternalStore(subscribe, read)
  const prs = linkedPullRequests(worktree)
  if (prs.length === 0) {
    return null
  }
  return (
    <div className="mt-0.5 mb-1 flex flex-col pl-7" style={style} data-agent-work-tree="">
      <button
        type="button"
        className="flex h-5 min-w-0 cursor-pointer items-center gap-1.5 rounded-sm px-1 text-[11px] leading-none text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        aria-expanded={open}
        onClick={() => appStoreActions.toggleCollapsedGroup(groupKey)}
      >
        <BotFoldChevron open={open} className="size-3" />
        <span className="min-w-0 truncate">
          {t('auto.components.TaskPage.backToPullRequests', 'Pull requests')}
        </span>
        <span className="tabular-nums">{prs.length}</span>
      </button>
      {(open ? prs : []).map((pr) => {
        const known = details[pr.url]
        const Icon = (known && getReviewStateIcon(known.state)) || GitPullRequest
        return (
          <div
            key={pr.url}
            className="flex h-5 min-w-0 items-center gap-1.5 px-1 text-[11px] leading-none"
          >
            <Icon
              className={cn(
                'size-3 shrink-0',
                known ? STATE_TEXT_TONE[known.state] : 'text-muted-foreground'
              )}
              aria-label={known?.state}
            />
            <a
              href={pr.url}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 flex-1 truncate text-foreground/80 hover:text-foreground hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {known?.title ?? t('workspace.agentWork.pullRequest', 'Pull request')}
            </a>
            <span className="shrink-0 tabular-nums text-muted-foreground">#{pr.number}</span>
          </div>
        )
      })}
    </div>
  )
}
