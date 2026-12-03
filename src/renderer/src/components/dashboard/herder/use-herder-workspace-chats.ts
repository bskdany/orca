import { useCallback, useMemo, useState } from 'react'
import { useAppStore } from '@/store'
import type {
  DashboardCard,
  DashboardSnapshot
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { isStructuredTab } from '../../../../../shared/agent-session/view/structured-agent-session-tab'
import { sortHerderChats } from './herder-pane-navigation'
import { dropLeafOnTarget, type HerderLayoutNode } from './herder-layout-tree'
import { detectDropZone } from './herder-layout-resize'
import type { HerderChatEntry, StructuredChatTab } from './HerderPaneCard'
import type { DragState } from './HerderSplitView'

export function useHerderWorkspaceChats(snapshot: DashboardSnapshot): {
  chats: HerderChatEntry[]
  chatsByTabId: Map<string, HerderChatEntry>
  validTabIds: Set<string>
} {
  const unifiedTabsByWorktree = useAppStore((state) => state.unifiedTabsByWorktree)

  const workspaceNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const ws of snapshot.workspaces ?? []) {
      names.set(ws.worktreeId, ws.worktreeName)
    }
    return names
  }, [snapshot.workspaces])

  const chats = useMemo(() => {
    const cardsByTabId = new Map<string, DashboardCard>()
    for (const card of snapshot.cards) {
      cardsByTabId.set(card.tabId, card)
    }
    const entries: HerderChatEntry[] = []
    for (const [worktreeId, tabs] of Object.entries(unifiedTabsByWorktree)) {
      for (const tab of tabs) {
        if (!isStructuredTab(tab) || !tab.agentSessionAgent) {
          continue
        }
        const structuredTab: StructuredChatTab = {
          ...tab,
          agentSessionAgent: tab.agentSessionAgent
        }
        const card = cardsByTabId.get(tab.id) ?? null
        const baseName =
          card?.worktreeName || workspaceNames.get(worktreeId) || tab.label || worktreeId
        const chatLabel = card?.conversationName || tab.label || ''
        const displayName =
          chatLabel && chatLabel !== baseName ? `${baseName} · ${chatLabel}` : baseName
        const bucket = baseName.startsWith('[you]') ? 'attention' : (card?.bucket ?? 'idle')
        entries.push({
          tabId: tab.id,
          tab: structuredTab,
          worktreeId,
          worktreeName: displayName,
          repoName: card?.repoName || '',
          agent: tab.agentSessionAgent,
          bucket,
          stateChangedAt: card?.stateChangedAt ?? tab.createdAt ?? 0,
          card
        })
      }
    }
    return sortHerderChats(entries)
  }, [snapshot.cards, unifiedTabsByWorktree, workspaceNames])

  const chatsByTabId = useMemo(
    () => new Map(chats.map((chat) => [chat.tabId, chat] as const)),
    [chats]
  )
  const validTabIds = useMemo(() => new Set(chats.map((chat) => chat.tabId)), [chats])

  return { chats, chatsByTabId, validTabIds }
}

export function useHerderPaneDrag({
  zoomed,
  leafCount,
  leafRefs,
  effectiveTree,
  onCommitTree,
  onFocusLeaf
}: {
  zoomed: boolean
  leafCount: number
  leafRefs: React.RefObject<Map<string, HTMLDivElement>>
  effectiveTree: HerderLayoutNode | null
  onCommitTree: (next: HerderLayoutNode | null) => void
  onFocusLeaf: (leafId: string) => void
}): {
  dragState: DragState | null
  startDrag: (sourceLeafId: string, sourceLabel: string, startEvent: React.PointerEvent) => void
} {
  const [dragState, setDragState] = useState<DragState | null>(null)

  const startDrag = useCallback(
    (sourceLeafId: string, sourceLabel: string, startEvent: React.PointerEvent) => {
      if (zoomed || leafCount < 2) {
        return
      }
      const startX = startEvent.clientX
      const startY = startEvent.clientY
      let dragging = false
      let latest: DragState | null = null

      const resolveTarget = (clientX: number, clientY: number) => {
        for (const [leafId, el] of leafRefs.current.entries()) {
          if (leafId === sourceLeafId) {
            continue
          }
          const rect = el.getBoundingClientRect()
          if (
            clientX >= rect.left &&
            clientX <= rect.right &&
            clientY >= rect.top &&
            clientY <= rect.bottom
          ) {
            return { targetLeafId: leafId, zone: detectDropZone(clientX, clientY, rect) }
          }
        }
        return { targetLeafId: null, zone: null }
      }

      const onMove = (ev: PointerEvent): void => {
        if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) {
          return
        }
        dragging = true
        const hit = resolveTarget(ev.clientX, ev.clientY)
        latest = {
          sourceLeafId,
          sourceLabel,
          clientX: ev.clientX,
          clientY: ev.clientY,
          targetLeafId: hit.targetLeafId,
          zone: hit.zone
        }
        setDragState(latest)
      }

      const onUp = (): void => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        setDragState(null)
        if (dragging && latest?.targetLeafId && latest.zone && effectiveTree) {
          onCommitTree(
            dropLeafOnTarget(effectiveTree, sourceLeafId, latest.targetLeafId, latest.zone)
          )
          onFocusLeaf(sourceLeafId)
        }
      }

      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [zoomed, leafCount, leafRefs, effectiveTree, onCommitTree, onFocusLeaf]
  )

  return { dragState, startDrag }
}
