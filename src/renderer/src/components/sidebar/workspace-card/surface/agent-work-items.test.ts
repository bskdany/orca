import { describe, expect, it } from 'vitest'
import { agentRowDot, orderWorkItems, type AgentWorkItem } from './agent-work-items'

const question: AgentWorkItem = { id: 'q', at: 1, kind: 'question', text: 'Plug a cable?' }
const merged: AgentWorkItem = { id: 'p', at: 3, kind: 'pr', number: 1, title: 'x', state: 'merged' }
const open: AgentWorkItem = { id: 'o', at: 2, kind: 'pr', number: 2, title: 'y', state: 'open' }

describe('agentRowDot', () => {
  it('ranks an open question over work, finished items and done', () => {
    expect(agentRowDot('completed', 'working', [question, merged])).toBe('question-working')
    expect(agentRowDot('completed', 'inactive', [question, merged])).toBe('question')
    expect(agentRowDot('in-review', 'monitoring', [merged])).toBe('question-working')
    expect(agentRowDot(undefined, 'monitoring', [merged])).toBe('working')
    expect(agentRowDot(undefined, 'inactive', [merged, open])).toBe('done')
    expect(agentRowDot('completed', 'inactive', [])).toBe('done')
    expect(agentRowDot('completed', 'inactive', [{ ...merged, acknowledged: true }])).toBe(
      'inactive'
    )
    expect(agentRowDot(undefined, 'inactive', [open])).toBe('inactive')
  })

  it('puts questions first, then newest first', () => {
    expect(orderWorkItems([open, question, merged]).map((item) => item.id)).toEqual(['q', 'p', 'o'])
  })
})
