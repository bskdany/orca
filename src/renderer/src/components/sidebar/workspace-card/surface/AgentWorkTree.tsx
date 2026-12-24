import React, { useContext, useState } from 'react'
import { Check } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import StatusIndicator from './StatusIndicator'
import {
  AgentWorkItemsContext,
  isFinishedWorkItem,
  orderWorkItems,
  useAgentWorkItems,
  type AgentWorkItem
} from './agent-work-items'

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
      : item.kind === 'subagent' && item.state === 'running'
        ? 'working'
        : item.kind === 'pr' && item.state === 'closed'
          ? 'inactive'
          : 'done'
  return <StatusIndicator status={status} showTooltip={false} aria-hidden="true" />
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
        {item.kind === 'question' ? item.text : item.title}
      </span>
      {item.kind === 'pr' ? (
        <span className="shrink-0 tabular-nums text-muted-foreground">#{item.number}</span>
      ) : null}
      {onAcknowledge ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={t('workspace.agentWork.acknowledge', 'Acknowledge')}
              className="hidden size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-worktree-sidebar-accent hover:text-foreground group-hover/work-item:inline-flex"
              onClick={(event) => {
                event.stopPropagation()
                onAcknowledge()
              }}
            >
              <Check className="size-3" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="left">
            {t('workspace.agentWork.acknowledge', 'Acknowledge')}
          </TooltipContent>
        </Tooltip>
      ) : null}
    </div>
  )
}

/** The agent's questions, PRs and subagents under its card; finished ones stay until acknowledged. */
export function AgentWorkTree({
  worktreeId,
  style
}: {
  worktreeId: string
  style?: React.CSSProperties
}): React.JSX.Element | null {
  const t = useTranslate()
  const { acknowledge } = useContext(AgentWorkItemsContext)
  const items = useAgentWorkItems(worktreeId)
  const [showAcknowledged, setShowAcknowledged] = useState(false)
  if (items.length === 0) {
    return null
  }
  const ordered = orderWorkItems(items)
  const open = ordered.filter((item) => !item.acknowledged)
  const acknowledged = ordered.filter((item) => item.acknowledged)
  return (
    <div className="mt-0.5 mb-1 flex flex-col pl-7" style={style} data-agent-work-tree="">
      <div className="scrollbar-sleek flex max-h-30 flex-col overflow-y-auto">
        {open.map((item) => (
          <WorkItemRow
            key={item.id}
            item={item}
            onAcknowledge={
              isFinishedWorkItem(item) ? () => acknowledge(worktreeId, item.id) : undefined
            }
          />
        ))}
      </div>
      {acknowledged.length > 0 ? (
        <>
          <button
            type="button"
            className="flex h-5 items-center gap-1.5 px-1 text-left text-[11px] leading-none text-muted-foreground/70 hover:text-muted-foreground"
            aria-expanded={showAcknowledged}
            onClick={() => setShowAcknowledged((shown) => !shown)}
          >
            <span className="inline-flex size-3 shrink-0 items-center justify-center">
              <Check className="size-3" />
            </span>
            {t('workspace.agentWork.acknowledgedCount', '{{count}} acknowledged', {
              count: acknowledged.length
            })}
          </button>
          {showAcknowledged ? (
            <div className="flex flex-col opacity-50">
              {acknowledged.map((item) => (
                <WorkItemRow key={item.id} item={item} />
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
