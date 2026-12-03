// @vitest-environment happy-dom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore } from '@/store'
import type { DashboardSnapshot } from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { AgentHerderPanes } from './AgentHerderPanes'

vi.mock('../../native-chat/NativeChatView', () => ({
  default: ({ sessionId, isFocusedGroup }: { sessionId: string; isFocusedGroup: boolean }) => (
    <div data-testid={`mock-chat-${sessionId}`} data-focused-group={String(isFocusedGroup)}>
      <textarea aria-label={`composer-${sessionId}`} />
    </div>
  )
}))

vi.mock('../../native-chat/pane/ownership/native-chat-pane-lifetime', () => ({
  NativeChatPaneLifetime: ({ children }: { children: React.ReactNode }) => <>{children}</>
}))

vi.mock('../../native-chat/host-access/native-chat-host-outage-owner', () => ({
  NativeChatHostOutageOwner: ({ children }: { children: React.ReactNode }) => <>{children}</>
}))

vi.mock('../../native-chat/composer/editor/native-chat-composer-editor-owner', () => ({
  NativeChatComposerEditorOwner: ({ children }: { children: React.ReactNode }) => <>{children}</>
}))

vi.mock('@/runtime/native-chat/session-ownership/structured-agent-session-owner', () => ({
  structuredAgentSessionOwnerForTab: () => 'local',
  structuredAgentSessionTargetForHost: () => ({ kind: 'local' })
}))

function makeSnapshot(): DashboardSnapshot {
  return {
    generatedAt: 1,
    cards: [
      {
        paneKey: 'tab-1:leaf-1',
        ptyId: null,
        agentType: 'antigravity',
        bucket: 'attention',
        dotState: 'waiting',
        task: 'Waiting task',
        repoId: 'repo-1',
        worktreeId: 'wt-1',
        tabId: 'tab-1',
        leafId: null,
        repoName: 'vibedded',
        worktreeName: '[you] HWE-781',
        startedAt: 100,
        finishedAt: null,
        stateChangedAt: 200,
        unseen: true
      },
      {
        paneKey: 'tab-2:leaf-2',
        ptyId: null,
        agentType: 'claude',
        bucket: 'working',
        dotState: 'working',
        task: 'Working task',
        repoId: 'repo-1',
        worktreeId: 'wt-2',
        tabId: 'tab-2',
        leafId: null,
        repoName: 'mediacore',
        worktreeName: '[auto] HWE-782',
        startedAt: 100,
        finishedAt: null,
        stateChangedAt: 150,
        unseen: false
      }
    ],
    workspaces: [
      {
        repoId: 'repo-1',
        worktreeId: 'wt-1',
        repoName: 'vibedded',
        worktreeName: '[you] HWE-781',
        hostKind: 'local',
        executionHostId: 'local',
        workspaceKind: 'worktree'
      },
      {
        repoId: 'repo-1',
        worktreeId: 'wt-2',
        repoName: 'mediacore',
        worktreeName: '[auto] HWE-782',
        hostKind: 'local',
        executionHostId: 'local',
        workspaceKind: 'worktree'
      }
    ]
  }
}

describe('AgentHerderPanes', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useAppStore.setState({
      unifiedTabsByWorktree: {
        'wt-1': [
          {
            id: 'tab-1',
            entityId: 'sess-1',
            groupId: 'grp-1',
            worktreeId: 'wt-1',
            contentType: 'agent-session',
            agentSessionAgent: 'antigravity',
            label: 'Chat 1',
            createdAt: 100
          } as never
        ],
        'wt-2': [
          {
            id: 'tab-2',
            entityId: 'sess-2',
            groupId: 'grp-2',
            worktreeId: 'wt-2',
            contentType: 'agent-session',
            agentSessionAgent: 'claude',
            label: 'Chat 2',
            createdAt: 110
          } as never
        ]
      }
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('mounts native chats across workspaces and navigates with Vim keys', async () => {
    const onReveal = vi.fn()
    const onClose = vi.fn()
    const { container } = render(
      <AgentHerderPanes snapshot={makeSnapshot()} onRevealAgent={onReveal} onClose={onClose} />
    )

    expect(await screen.findByTestId('mock-chat-sess-1')).toBeTruthy()
    expect(await screen.findByTestId('mock-chat-sess-2')).toBeTruthy()

    const panes = Array.from(container.querySelectorAll<HTMLElement>('[data-herder-pane-index]'))
    expect(panes).toHaveLength(2)
    vi.spyOn(panes[0], 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 500,
      height: 400,
      right: 500,
      bottom: 400,
      x: 0,
      y: 0,
      toJSON: () => ({})
    })
    vi.spyOn(panes[1], 'getBoundingClientRect').mockReturnValue({
      left: 510,
      top: 0,
      width: 500,
      height: 400,
      right: 1010,
      bottom: 400,
      x: 510,
      y: 0,
      toJSON: () => ({})
    })

    expect(panes[0].getAttribute('data-herder-pane-focused')).toBe('true')

    await act(async () => {
      fireEvent.keyDown(document, { key: 'l' })
    })
    expect(panes[1].getAttribute('data-herder-pane-focused')).toBe('true')

    await act(async () => {
      fireEvent.keyDown(document, { key: 'h' })
    })
    expect(panes[0].getAttribute('data-herder-pane-focused')).toBe('true')

    await act(async () => {
      fireEvent.keyDown(document, { key: 'i' })
    })
    expect(document.activeElement?.getAttribute('aria-label')).toBe('composer-sess-1')

    await act(async () => {
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' })
    })
    expect(document.activeElement?.getAttribute('aria-label')).not.toBe('composer-sess-1')

    await act(async () => {
      fireEvent.keyDown(document, { key: 'z' })
    })
    expect(container.querySelectorAll('[data-herder-pane-index]')).toHaveLength(1)

    await act(async () => {
      fireEvent.keyDown(document, { key: 'z' })
    })
    expect(container.querySelectorAll('[data-herder-pane-index]')).toHaveLength(2)
  })
})
