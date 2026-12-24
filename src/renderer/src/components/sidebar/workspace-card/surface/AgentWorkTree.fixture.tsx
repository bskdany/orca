import { useAppStore } from '@/store'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { Worktree, WorkspaceAttachment } from '../../../../../../shared/worktree/types'
import type { AgentChildWorkView } from '../../../../../../shared/agent-status/child-work/agent-status-child-work-view'
import { DEFAULT_WORKTREE_CARD_PROPERTIES } from '../../../../../../shared/worktree/row-display/card-properties'
import {
  FIXTURE_REPO,
  MINUTE,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../../worktree-card-slot-fixture-seeds'
import WorktreeCard from './WorktreeCard'
import { acknowledgeWorkItems, rememberPullRequest } from './agent-work-item-sources'
import type { PullRequestState } from './agent-work-items'

const now = Date.now()

function helper(name: string, startedMinutesAgo: number): AgentChildWorkView {
  return {
    id: name,
    kind: 'agent',
    name,
    state: 'working',
    membership: 'live',
    firstObservedAt: now - startedMinutesAgo * MINUTE,
    observedAt: now,
    stoppable: true,
    invocation: { invocationId: `spawn-${name}`, generation: 1 }
  }
}

const SEEDS: WorkspaceSeed[] = [
  {
    id: 'hwe-1080',
    name: 'hwe-1080-spider-where-it-stands',
    agents: [
      {
        agentType: 'claude',
        state: 'working',
        minutesAgo: 1,
        toolName: 'Bash',
        children: [helper('Spider CI one-minute check', 12), helper('Read boot log', 2)]
      }
    ]
  },
  {
    id: 'hwe-1005',
    name: 'hwe-1005-rollout-owner',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 40 }]
  },
  {
    id: 'hwe-1075',
    name: 'hwe-1075-one-version-service',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 25 }]
  },
  {
    id: 'hwe-1023',
    name: 'hwe-1023-sentry-style-alerts',
    agents: [
      {
        agentType: 'claude',
        state: 'working',
        minutesAgo: 2,
        toolName: 'Edit'
      }
    ]
  },
  {
    id: 'bsk-152',
    name: 'bsk-152-rattle',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 300 }]
  }
]

type FixturePR = {
  number: number
  title: string
  state: PullRequestState
  acknowledged?: boolean
}

const WORKSPACES: Record<
  string,
  Pick<Worktree, 'workspaceStatus' | 'comment'> & { prs: FixturePR[] }
> = {
  'hwe-1080': {
    workspaceStatus: 'in-review',
    comment: 'Can someone plug a second USB cable into atlaspd4?',
    prs: [
      { number: 2411, title: 'spider: one-minute CI smoke', state: 'open' },
      { number: 2398, title: 'spider: board bring-up notes', state: 'merged' },
      {
        number: 2390,
        title: 'spider: flash script for AR9481',
        state: 'merged'
      },
      { number: 2386, title: 'spider: power rail table', state: 'merged' },
      {
        number: 2381,
        title: 'spider: udev rule for the debug port',
        state: 'closed',
        acknowledged: true
      }
    ]
  },
  'hwe-1005': {
    workspaceStatus: 'in-review',
    comment: 'Can you pin the 19 cards and send Lyon the message?',
    prs: [
      {
        number: 1172,
        title: 'rollout: owner per release ring',
        state: 'merged'
      },
      {
        number: 1166,
        title: 'rollout: card pin list from Pulse',
        state: 'merged'
      }
    ]
  },
  'hwe-1075': {
    workspaceStatus: 'completed',
    comment: '',
    prs: [
      {
        number: 588,
        title: 'version-service: one endpoint for all families',
        state: 'merged'
      },
      {
        number: 585,
        title: 'pulse: read versions from the service',
        state: 'merged'
      }
    ]
  },
  'hwe-1023': {
    workspaceStatus: 'in-progress',
    comment: '',
    prs: [
      {
        number: 731,
        title: 'alerts: Sentry-style grouping for device errors',
        state: 'open'
      }
    ]
  },
  'bsk-152': {
    workspaceStatus: 'completed',
    comment: '',
    prs: [
      {
        number: 640,
        title: 'rattle: one alert per unit',
        state: 'merged',
        acknowledged: true
      }
    ]
  }
}

const prUrl = (number: number): string => `https://github.com/stablyai/orca/pull/${number}`

function worktreeFor(seed: WorkspaceSeed): Worktree {
  const { prs, ...status } = WORKSPACES[seed.id]
  return {
    ...makeWorktree(seed, now),
    ...status,
    linkedItems: prs.map((pr): WorkspaceAttachment => ({
      provider: 'github',
      type: 'pr',
      number: pr.number,
      url: prUrl(pr.number)
    }))
  }
}

function seedWorkItems(): void {
  for (const seed of SEEDS) {
    const { prs } = WORKSPACES[seed.id]
    for (const pr of prs) {
      rememberPullRequest(prUrl(pr.number), {
        state: pr.state,
        title: pr.title,
        readAt: now
      })
    }
    acknowledgeWorkItems(
      seed.id,
      prs.filter((pr) => pr.acknowledged).map((pr) => prUrl(pr.number))
    )
  }
}

export const sidebar = defineFixture({
  width: 320,
  setup: () => {
    seedWorkspaces(SEEDS, now)
    seedWorkItems()
    useAppStore.setState((state) => ({
      settings: state.settings && {
        ...state.settings,
        experimentalNewWorktreeCardStyle: false
      },
      worktreeCardProperties: DEFAULT_WORKTREE_CARD_PROPERTIES,
      worktreesByRepo: {
        ...state.worktreesByRepo,
        [FIXTURE_REPO.id]: SEEDS.map(worktreeFor)
      }
    }))
  },
  render: () => (
    <div className="flex flex-col gap-0.5 bg-worktree-sidebar py-1.5 text-worktree-sidebar-foreground">
      {SEEDS.map((seed) => (
        <div key={seed.id} className="relative" data-worktree-id={seed.id}>
          <WorktreeCard
            worktree={worktreeFor(seed)}
            repo={FIXTURE_REPO}
            isActive={false}
            hideRepoBadge
            contentIndent={20}
            flushSurface
            nativeDragEnabled={false}
          />
        </div>
      ))}
    </div>
  )
})
