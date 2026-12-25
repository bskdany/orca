import { useWorktreeHasHeldBrowserPrompt } from '@/components/browser-pane/page-prompts/browser-page-prompt-held-state'
import React from 'react'

import { cn } from '@/lib/class-names'
import { useWslHostOffForRepo } from '../review/use-wsl-host-off-review'
import { WorktreeCardStatusSlot } from './WorktreeCardStatusSlot'
import { useWorktreeActivityStatus } from '../activity/use-worktree-activity-status'
import type { WorktreeCardController } from '../controller/use-worktree-card-controller'
import { useWorktreeCardLineageLaneStatus } from './worktree-card-title-status'

/** The card's leading status lane: activity, review and the unread toggle or dot. */
export function WorktreeCardStatusLane({
  card,
  showUnreadAction
}: {
  card: WorktreeCardController
  showUnreadAction: boolean
}): React.JSX.Element {
  const isWindowMarker = Boolean(card.windowMarkerOwnerKey || card.windowMarkerLabel)
  const hasHeldBrowserPrompt = useWorktreeHasHeldBrowserPrompt(card.worktree.id)
  const reviewStale = useWslHostOffForRepo(card.repo)
  const lineageStatus = useWorktreeCardLineageLaneStatus()
  const activity = useWorktreeActivityStatus(card.worktree.id)
  const dot = agentRowDot(card.worktree.workspaceStatus, activity)

  if (isWindowMarker) {
    return (
      <div
        className={cn(
          'flex shrink-0 justify-center',
          card.newCardStyle ? 'mr-1 w-5 items-center' : 'w-4 items-center',
          card.affiliateListMode && 'px-1'
        )}
        data-worktree-card-status-slot=""
      />
    )
  }

  return (
    <div
      className={cn(
        'flex shrink-0 justify-center',
        card.newCardStyle ? 'mr-1 w-5 items-center' : 'items-start pt-[2px]',
        card.affiliateListMode && 'px-1'
      )}
      data-worktree-card-status-slot=""
    >
      <WorktreeCardStatusSlot
        worktreeId={card.worktree.id}
        status={LANE_STATUS[dot]}
        statusWorking={dot === 'question-working'}
        showStatus={card.showStatus}
        showUnreadAction={showUnreadAction}
        isUnread={false}
        hasHeldBrowserPrompt={hasHeldBrowserPrompt}
        lineageStatus={lineageStatus}
        unreadTooltip={card.unreadTooltip}
        onPointerDown={card.stopQuickActionPointerPropagation}
        onToggleUnread={card.handleToggleUnreadQuick}
        prDisplay={card.statusLaneReview}
        reviewChecks={card.reviewChecks.total > 0 ? card.reviewChecks : undefined}
        newCardStyle={card.newCardStyle}
        hasBranchIdentity={Boolean(card.branchIdentityDisplay)}
        reviewStale={reviewStale}
      />
    </div>
  )
}

const LANE_STATUS = {
  question: 'failed',
  'question-working': 'failed',
  working: 'working',
  done: 'done',
  inactive: 'inactive'
} as const

type AgentRowDot = keyof typeof LANE_STATUS

function agentRowDot(workspaceStatus: string | undefined, activity: string): AgentRowDot {
  const working = activity === 'working' || activity === 'monitoring'
  if (workspaceStatus === 'in-review') {
    return working ? 'question-working' : 'question'
  }
  if (working) {
    return 'working'
  }
  return workspaceStatus === 'completed' ? 'done' : 'inactive'
}
