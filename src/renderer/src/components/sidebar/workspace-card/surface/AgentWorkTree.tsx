import React, { useState } from 'react'
import { Check, CheckCheck } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { Worktree } from '../../../../../../shared/worktree/types'
import StatusIndicator from './StatusIndicator'
import { useWorktreeActivityStatus } from '../activity/use-worktree-activity-status'
import {
  isAgentWorking,
  isFinishedWorkItem,
  splitWorkLines,
  type AgentWorkItem
} from './agent-work-items'
import {
  acknowledgeWorkItems,
  useAgentWorkItems,
  usePullRequestStateLoader
} from './agent-work-item-sources'

function WorkItemDot({ item }: { item: AgentWorkItem }): React.JSX.Element {
  if (item.kind === 'pr' && item.state === 'open') {
    return (
      <span className="inline-flex size-3 shrink-0 items-center justify-center">
        <span className="block size-2 rounded-full border-[1.5px] border-agent-working" />
      </span>
    )
  }
  const status =
    item.kind === 'question'
      ? 'failed'
      : item.kind === 'now'
        ? 'working'
        : item.state === 'closed'
          ? 'inactive'
          : 'done'
  return <StatusIndicator status={status} showTooltip={false} aria-hidden="true" />
}

function AcknowledgeButton({
  label,
  onClick,
  className,
  children
}: {
  label: string
  onClick: () => void
  className: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={className}
          onClick={(event) => {
            event.stopPropagation()
            onClick()
          }}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  )
}

function WorkItemRow({
  item,
  onAcknowledge
}: {
  item: AgentWorkItem
  onAcknowledge?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      className="group/work-item flex h-5 min-w-0 items-center gap-1.5 rounded-sm px-1 text-[11px] leading-none worktree-agent-row-hover"
      data-agent-work-item={item.kind}
    >
      <WorkItemDot item={item} />
      <span className="min-w-0 flex-1 truncate text-foreground/80">
        {item.kind === 'pr'
          ? (item.title ?? t('workspace.agentWork.pullRequest', 'Pull request'))
          : item.kind === 'question'
            ? item.text
            : item.title}
      </span>
      {item.kind === 'pr' ? (
        <span className="shrink-0 tabular-nums text-muted-foreground">#{item.number}</span>
      ) : null}
      {onAcknowledge ? (
        <AcknowledgeButton
          label={t('workspace.agentWork.acknowledge', 'Acknowledge')}
          onClick={onAcknowledge}
          className="hidden size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-worktree-sidebar-accent hover:text-foreground group-hover/work-item:inline-flex"
        >
          <Check className="size-3" />
        </AcknowledgeButton>
      ) : null}
    </div>
  )
}

function FoldButton({
  expanded,
  onToggle,
  children
}: {
  expanded: boolean
  onToggle: () => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      className="flex h-5 items-center gap-1.5 px-1 text-left text-[11px] leading-none text-muted-foreground/70 hover:text-muted-foreground"
      aria-expanded={expanded}
      onClick={(event) => {
        event.stopPropagation()
        onToggle()
      }}
    >
      {children}
    </button>
  )
}

/** "Acknowledge all" on the agent's row, offered once the agent stops working. */
export function AgentAcknowledgeAll({
  worktree
}: {
  worktree: Worktree
}): React.JSX.Element | null {
  const t = useTranslate()
  const activity = useWorktreeActivityStatus(worktree.id)
  const finished = useAgentWorkItems(worktree).filter(
    (item) => isFinishedWorkItem(item) && item.kind === 'pr' && !item.acknowledged
  )
  if (isAgentWorking(activity) || finished.length === 0) {
    return null
  }
  return (
    <AcknowledgeButton
      label={t('workspace.agentWork.acknowledgeAll', 'Acknowledge all')}
      onClick={() =>
        acknowledgeWorkItems(
          worktree.id,
          finished.map((item) => item.id)
        )
      }
      className="absolute top-1.5 right-1.5 z-10 hidden size-5 items-center justify-center rounded-sm bg-worktree-sidebar text-muted-foreground hover:bg-worktree-sidebar-accent hover:text-foreground group-hover/agent-card:inline-flex"
    >
      <CheckCheck className="size-3.5" />
    </AcknowledgeButton>
  )
}

/** The agent's question, its PRs and one long-running helper under its row; finished PRs stay until acknowledged. */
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
  usePullRequestStateLoader(worktree, repo)
  const items = useAgentWorkItems(worktree)
  const [showMore, setShowMore] = useState(false)
  const [showAcknowledged, setShowAcknowledged] = useState(false)
  const { visible, more, acknowledged } = splitWorkLines(items)
  if (visible.length === 0) {
    return null
  }
  const row = (item: AgentWorkItem, acknowledgeable = true) => (
    <WorkItemRow
      key={item.id}
      item={item}
      onAcknowledge={
        acknowledgeable && isFinishedWorkItem(item)
          ? () => acknowledgeWorkItems(worktree.id, [item.id])
          : undefined
      }
    />
  )
  return (
    <div className="mt-0.5 mb-1 flex flex-col pl-7" style={style} data-agent-work-tree="">
      {visible.map((item) => row(item))}
      {more.length > 0 ? (
        <>
          {showMore ? more.map((item) => row(item)) : null}
          <FoldButton expanded={showMore} onToggle={() => setShowMore((shown) => !shown)}>
            <span className="inline-flex size-3 shrink-0" />
            {showMore
              ? t('workspace.agentWork.fewer', 'Show fewer')
              : t('workspace.agentWork.moreCount', '+{{count}} more', {
                  count: more.length
                })}
          </FoldButton>
        </>
      ) : null}
      {acknowledged.length > 0 ? (
        <>
          <FoldButton
            expanded={showAcknowledged}
            onToggle={() => setShowAcknowledged((shown) => !shown)}
          >
            <span className="inline-flex size-3 shrink-0 items-center justify-center">
              <Check className="size-3" />
            </span>
            {t('workspace.agentWork.acknowledgedCount', '{{count}} acknowledged', {
              count: acknowledged.length
            })}
          </FoldButton>
          {showAcknowledged ? (
            <div className="flex flex-col opacity-50">
              {acknowledged.map((item) => row(item, false))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
