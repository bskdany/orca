import { describe, expect, it } from 'vitest'
import type { AgentChildWorkView } from '../../../../../../shared/agent-status/child-work/agent-status-child-work-view'
import {
  agentRowDot,
  buildAgentWorkItems,
  longestRunningChild,
  NOW_LINE_MIN_MS,
  splitWorkLines,
  type AgentPullRequest
} from './agent-work-items'

const pr = (number: number, state: AgentPullRequest['state']): AgentPullRequest => ({
  url: `https://github.com/o/r/pull/${number}`,
  number,
  state
})

const build = (
  overrides: Partial<Parameters<typeof buildAgentWorkItems>[0]> = {}
): ReturnType<typeof buildAgentWorkItems> =>
  buildAgentWorkItems({
    workspaceStatus: 'in-progress',
    comment: '',
    pullRequests: [],
    acknowledged: new Set(),
    now: null,
    ...overrides
  })

const child = (
  id: string,
  startedAgo: number,
  extra: Partial<AgentChildWorkView> = {}
): AgentChildWorkView => ({
  id,
  kind: 'agent',
  name: id,
  state: 'working',
  membership: 'live',
  firstObservedAt: 10 * NOW_LINE_MIN_MS - startedAgo,
  observedAt: 0,
  stoppable: true,
  invocation: { invocationId: id, generation: 1 },
  ...extra
})

describe('agentRowDot', () => {
  it('ranks an open question over work, finished PRs and done', () => {
    const question = build({ workspaceStatus: 'in-review', comment: 'Plug a cable?' })
    const merged = build({ pullRequests: [pr(1, 'merged')] })
    const mergedAndOpen = build({ pullRequests: [pr(1, 'merged'), pr(2, 'open')] })
    expect(agentRowDot('in-review', 'working', question)).toBe('question-working')
    expect(agentRowDot('in-review', 'inactive', question)).toBe('question')
    expect(agentRowDot(undefined, 'monitoring', merged)).toBe('working')
    expect(agentRowDot(undefined, 'inactive', mergedAndOpen)).toBe('done')
    expect(agentRowDot('completed', 'inactive', [])).toBe('done')
    const acknowledged = build({
      pullRequests: [pr(1, 'merged')],
      acknowledged: new Set([pr(1, 'merged').url])
    })
    expect(agentRowDot('completed', 'inactive', acknowledged)).toBe('inactive')
    expect(agentRowDot(undefined, 'inactive', build({ pullRequests: [pr(2, 'open')] }))).toBe(
      'inactive'
    )
  })
})

describe('buildAgentWorkItems', () => {
  it('orders the question, open PRs, unacknowledged finished PRs, the now line, then acknowledged', () => {
    const items = build({
      workspaceStatus: 'in-review',
      comment: ' Merge it? ',
      pullRequests: [pr(1, 'merged'), pr(2, 'open'), pr(3, 'closed'), pr(4, 'merged')],
      acknowledged: new Set([pr(4, 'merged').url, pr(2, 'open').url]),
      now: { title: 'CI check', startedAt: 0 }
    })
    expect(items.map((item) => (item.kind === 'pr' ? item.number : item.kind))).toEqual([
      'question',
      2,
      1,
      3,
      'now',
      4
    ])
    expect(items[0]).toMatchObject({ text: 'Merge it?' })
    expect(items[1]).toMatchObject({ acknowledged: false })
  })

  it('folds lines past four into more and acknowledged ones apart', () => {
    const items = build({
      pullRequests: [1, 2, 3, 4, 5, 6].map((n) => pr(n, 'merged')),
      acknowledged: new Set([pr(6, 'merged').url])
    })
    const { visible, more, acknowledged } = splitWorkLines(items)
    expect([visible.length, more.length, acknowledged.length]).toEqual([4, 1, 1])
  })

  it('shows nothing once everything is acknowledged', () => {
    const items = build({
      pullRequests: [pr(1, 'merged')],
      acknowledged: new Set([pr(1, 'merged').url])
    })
    expect(splitWorkLines(items).visible).toEqual([])
  })
})

describe('longestRunningChild', () => {
  const now = 10 * NOW_LINE_MIN_MS
  it('names the oldest live subagent or workflow that ran five minutes', () => {
    expect(
      longestRunningChild(
        [
          child('short', NOW_LINE_MIN_MS - 1),
          child('flow', 2 * NOW_LINE_MIN_MS, { kind: 'workflow' }),
          child('oldest', 3 * NOW_LINE_MIN_MS)
        ],
        now
      )
    ).toEqual({ title: 'oldest', startedAt: now - 3 * NOW_LINE_MIN_MS })
  })

  it('skips shells, monitors, short and settled work', () => {
    expect(
      longestRunningChild(
        [
          child('shell', 3 * NOW_LINE_MIN_MS, { kind: 'command' }),
          child('monitor', 3 * NOW_LINE_MIN_MS, { kind: 'monitor' }),
          child('done', 3 * NOW_LINE_MIN_MS, { membership: 'settled', state: 'done' }),
          child('short', NOW_LINE_MIN_MS - 1)
        ],
        now
      )
    ).toBeNull()
  })
})
