import React, { useMemo, useState } from 'react'
import { useAppStore } from '@/store'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { Worktree } from '../../../../../../shared/worktree/types'
import { DEFAULT_WORKTREE_CARD_PROPERTIES } from '../../../../../../shared/worktree/row-display/card-properties'
import {
  FIXTURE_REPO,
  MINUTE,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../../worktree-card-slot-fixture-seeds'
import WorktreeCard from './WorktreeCard'
import { AgentWorkItemsContext, type AgentWorkItem } from './agent-work-items'

const now = Date.now()
const ago = (minutes: number): number => now - minutes * MINUTE

const SEEDS: WorkspaceSeed[] = [
  {
    id: 'hwe-1080',
    name: 'hwe-1080-spider-where-it-stands',
    agents: [{ agentType: 'claude', state: 'working', minutesAgo: 1, toolName: 'Bash' }]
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
    agents: [{ agentType: 'claude', state: 'working', minutesAgo: 2, toolName: 'Edit' }]
  },
  {
    id: 'bsk-152',
    name: 'bsk-152-rattle',
    agents: [{ agentType: 'claude', state: 'done', minutesAgo: 300 }]
  }
]

const WORKSPACE_STATUS: Record<string, Worktree['workspaceStatus']> = { 'hwe-1075': 'completed' }

const ITEMS: Record<string, AgentWorkItem[]> = {
  'hwe-1080': [
    {
      id: 'q1',
      at: ago(12),
      kind: 'question',
      text: 'Can someone plug a second USB cable into atlaspd4?'
    },
    {
      id: 's1',
      at: ago(3),
      kind: 'subagent',
      title: 'Spider CI one-minute check',
      state: 'running'
    },
    {
      id: 'p2411',
      at: ago(8),
      kind: 'pr',
      number: 2411,
      title: 'spider: one-minute CI smoke',
      state: 'open'
    },
    {
      id: 'p2398',
      at: ago(55),
      kind: 'pr',
      number: 2398,
      title: 'spider: board bring-up notes',
      state: 'merged'
    },
    {
      id: 'p2390',
      at: ago(90),
      kind: 'pr',
      number: 2390,
      title: 'spider: flash script for AR9481',
      state: 'merged'
    },
    {
      id: 's0',
      at: ago(120),
      kind: 'subagent',
      title: 'Read AR9481 boot logs',
      state: 'finished',
      acknowledged: true
    },
    {
      id: 'p2381',
      at: ago(240),
      kind: 'pr',
      number: 2381,
      title: 'spider: udev rule for the debug port',
      state: 'closed',
      acknowledged: true
    }
  ],
  'hwe-1005': [
    {
      id: 'q1',
      at: ago(30),
      kind: 'question',
      text: 'Can you pin the 19 cards and send Lyon the message?'
    },
    {
      id: 'p1',
      at: ago(70),
      kind: 'pr',
      number: 1172,
      title: 'rollout: owner per release ring',
      state: 'merged'
    },
    {
      id: 'p2',
      at: ago(150),
      kind: 'pr',
      number: 1166,
      title: 'rollout: card pin list from Pulse',
      state: 'merged'
    }
  ],
  'hwe-1075': [
    {
      id: 'p1',
      at: ago(26),
      kind: 'pr',
      number: 588,
      title: 'version-service: one endpoint for all families',
      state: 'merged'
    },
    {
      id: 'p2',
      at: ago(60),
      kind: 'pr',
      number: 585,
      title: 'pulse: read versions from the service',
      state: 'merged'
    },
    {
      id: 'p3',
      at: ago(95),
      kind: 'pr',
      number: 581,
      title: 'version-service: Shark and Spider builds',
      state: 'merged'
    }
  ],
  'hwe-1023': [
    {
      id: 's1',
      at: ago(4),
      kind: 'subagent',
      title: 'Group Sentry issues by unit',
      state: 'running'
    },
    {
      id: 'p1',
      at: ago(20),
      kind: 'pr',
      number: 731,
      title: 'alerts: Sentry-style grouping for device errors',
      state: 'open'
    }
  ]
}

function worktreeFor(seed: WorkspaceSeed): Worktree {
  return { ...makeWorktree(seed, now), workspaceStatus: WORKSPACE_STATUS[seed.id] }
}

function AgentTreeSidebar(): React.JSX.Element {
  const [itemsByWorktree, setItemsByWorktree] = useState(ITEMS)
  const source = useMemo(
    () => ({
      itemsByWorktree,
      acknowledge: (worktreeId: string, itemId: string) =>
        setItemsByWorktree((current) => ({
          ...current,
          [worktreeId]: current[worktreeId].map((item) =>
            item.id === itemId ? { ...item, acknowledged: true } : item
          )
        }))
    }),
    [itemsByWorktree]
  )
  return (
    <AgentWorkItemsContext.Provider value={source}>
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
    </AgentWorkItemsContext.Provider>
  )
}

export const sidebar = defineFixture({
  width: 320,
  setup: () => {
    seedWorkspaces(SEEDS, now)
    useAppStore.setState((state) => ({
      settings: state.settings && { ...state.settings, experimentalNewWorktreeCardStyle: false },
      worktreeCardProperties: DEFAULT_WORKTREE_CARD_PROPERTIES,
      worktreesByRepo: {
        ...state.worktreesByRepo,
        [FIXTURE_REPO.id]: SEEDS.map(worktreeFor)
      }
    }))
  },
  render: () => <AgentTreeSidebar />
})
