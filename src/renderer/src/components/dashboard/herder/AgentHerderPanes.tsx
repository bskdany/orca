import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import type {
  DashboardCard,
  DashboardRevealAgentArgs,
  DashboardSnapshot
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import { isStructuredTab } from '../../../../../shared/agent-session/view/structured-agent-session-tab'
import {
  findSpatialNeighborPane,
  herderGridColumns,
  isEditableElement,
  sortHerderChats,
  type VimDirection
} from './herder-pane-navigation'
import { HerderPaneCard, type HerderChatEntry, type StructuredChatTab } from './HerderPaneCard'
import { HerderHelpOverlay, HerderPickerOverlay } from './HerderOverlays'
import {
  focusComposerInPane,
  loadSavedPaneIds,
  savePaneIds,
  scrollPaneBody,
  useHerderVimKeys
} from './use-herder-vim-keys'

export type AgentHerderPanesProps = {
  snapshot: DashboardSnapshot
  onRevealAgent: (args: DashboardRevealAgentArgs) => void
  onClose: () => void
  headerActions?: React.ReactNode
}

export function AgentHerderPanes({
  snapshot,
  onRevealAgent,
  onClose,
  headerActions
}: AgentHerderPanesProps): React.JSX.Element {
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
        const isYouWaiting = baseName.startsWith('[you]')
        const bucket = isYouWaiting ? 'attention' : (card?.bucket ?? 'idle')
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

  const [paneTabIds, setPaneTabIds] = useState<string[]>(() => loadSavedPaneIds())
  const [userCustomized, setUserCustomized] = useState(() => loadSavedPaneIds().length > 0)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [insertMode, setInsertMode] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerIndex, setPickerIndex] = useState(0)
  const [helpOpen, setHelpOpen] = useState(false)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const pickerInputRef = useRef<HTMLInputElement | null>(null)
  const paneRefs = useRef(new Map<number, HTMLDivElement>())

  const registerPaneRef = useCallback((index: number, el: HTMLDivElement | null) => {
    if (el) {
      paneRefs.current.set(index, el)
    } else {
      paneRefs.current.delete(index)
    }
  }, [])

  const effectivePaneTabIds = useMemo(() => {
    const valid = paneTabIds.filter((id) => chatsByTabId.has(id))
    if (userCustomized && valid.length > 0) {
      return valid
    }
    return chats.slice(0, 4).map((chat) => chat.tabId)
  }, [paneTabIds, userCustomized, chatsByTabId, chats])

  useEffect(() => {
    if (userCustomized && effectivePaneTabIds.length > 0) {
      savePaneIds(effectivePaneTabIds)
    }
  }, [userCustomized, effectivePaneTabIds])

  const clampedFocusedIndex = Math.min(focusedIndex, Math.max(0, effectivePaneTabIds.length - 1))

  const filteredPickerChats = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) {
      return chats
    }
    return chats.filter(
      (chat) =>
        chat.worktreeName.toLowerCase().includes(q) ||
        chat.repoName.toLowerCase().includes(q) ||
        chat.agent.toLowerCase().includes(q)
    )
  }, [chats, pickerQuery])

  const moveFocus = useCallback(
    (direction: VimDirection, keepInsert: boolean) => {
      if (zoomed) {
        return
      }
      const rects = Array.from(paneRefs.current.entries()).map(([index, el]) => {
        const rect = el.getBoundingClientRect()
        return { index, left: rect.left, top: rect.top, width: rect.width, height: rect.height }
      })
      const next = findSpatialNeighborPane(rects, clampedFocusedIndex, direction)
      if (next === null) {
        return
      }
      setFocusedIndex(next)
      if (keepInsert) {
        requestAnimationFrame(() => focusComposerInPane(paneRefs.current.get(next) ?? null))
      }
    },
    [zoomed, clampedFocusedIndex]
  )

  const addPane = useCallback(() => {
    const used = new Set(effectivePaneTabIds)
    const nextChat = chats.find((chat) => !used.has(chat.tabId)) ?? chats[0]
    if (!nextChat) {
      return
    }
    setZoomed(false)
    const nextIds = [...effectivePaneTabIds, nextChat.tabId]
    setUserCustomized(true)
    setPaneTabIds(nextIds)
    setFocusedIndex(nextIds.length - 1)
  }, [effectivePaneTabIds, chats])

  const closePane = useCallback(
    (targetIndex: number) => {
      if (effectivePaneTabIds.length <= 1) {
        return
      }
      const nextIds = effectivePaneTabIds.filter((_, index) => index !== targetIndex)
      setUserCustomized(true)
      setPaneTabIds(nextIds)
      setFocusedIndex(Math.min(targetIndex, nextIds.length - 1))
      setZoomed(false)
    },
    [effectivePaneTabIds]
  )

  const assignPickerChat = useCallback(
    (chat: HerderChatEntry | undefined) => {
      if (!chat) {
        return
      }
      const nextIds = [...effectivePaneTabIds]
      nextIds[clampedFocusedIndex] = chat.tabId
      setUserCustomized(true)
      setPaneTabIds(nextIds)
      setPickerOpen(false)
      setPickerQuery('')
    },
    [effectivePaneTabIds, clampedFocusedIndex]
  )

  const openPicker = useCallback(() => {
    setPickerQuery('')
    setPickerIndex(0)
    setPickerOpen(true)
    requestAnimationFrame(() => pickerInputRef.current?.focus())
  }, [])

  const handleSwapAt = useCallback(
    (index: number) => {
      setFocusedIndex(index)
      openPicker()
    },
    [openPicker]
  )

  const handleToggleZoomAt = useCallback((index: number) => {
    setFocusedIndex(index)
    setZoomed((z) => !z)
  }, [])

  const revealPaneChat = useCallback(
    (entry: HerderChatEntry | undefined) => {
      if (!entry) {
        return
      }
      onRevealAgent({
        repoId: entry.card?.repoId ?? '',
        worktreeId: entry.worktreeId,
        tabId: entry.tabId,
        leafId: entry.card?.leafId ?? null,
        executionHostId: entry.card?.executionHostId ?? entry.tab.executionHostId
      })
    },
    [onRevealAgent]
  )

  useEffect(() => {
    const handleFocusIn = (event: FocusEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) {
        return
      }
      setInsertMode(isEditableElement(event.target))
      for (const [index, el] of paneRefs.current.entries()) {
        if (el.contains(event.target as Node)) {
          setFocusedIndex(index)
          break
        }
      }
    }
    const handleFocusOut = (): void => {
      requestAnimationFrame(() => {
        setInsertMode(
          Boolean(
            rootRef.current?.contains(document.activeElement) &&
            isEditableElement(document.activeElement)
          )
        )
      })
    }
    document.addEventListener('focusin', handleFocusIn, true)
    document.addEventListener('focusout', handleFocusOut, true)
    return () => {
      document.removeEventListener('focusin', handleFocusIn, true)
      document.removeEventListener('focusout', handleFocusOut, true)
    }
  }, [])

  useHerderVimKeys({
    helpOpen,
    pickerOpen,
    pickerCount: filteredPickerChats.length,
    paneCount: effectivePaneTabIds.length,
    onCloseHelp: () => setHelpOpen(false),
    onOpenHelp: () => setHelpOpen(true),
    onClosePicker: () => setPickerOpen(false),
    onOpenPicker: openPicker,
    onMovePicker: (delta) =>
      setPickerIndex((i) => Math.max(0, Math.min(filteredPickerChats.length - 1, i + delta))),
    onConfirmPicker: () => assignPickerChat(filteredPickerChats[pickerIndex]),
    onMoveFocus: moveFocus,
    onSelectPane: setFocusedIndex,
    onFocusComposer: () => focusComposerInPane(paneRefs.current.get(clampedFocusedIndex) ?? null),
    onExitInsert: () => setInsertMode(false),
    onToggleZoom: () => setZoomed((z) => !z),
    onAddPane: addPane,
    onClosePane: () => closePane(clampedFocusedIndex),
    onRevealPane: () =>
      revealPaneChat(chatsByTabId.get(effectivePaneTabIds[clampedFocusedIndex] ?? '')),
    onScroll: (mode) => scrollPaneBody(paneRefs.current.get(clampedFocusedIndex) ?? null, mode),
    onCloseOverlay: onClose
  })

  const visibleIndices = zoomed
    ? [clampedFocusedIndex]
    : effectivePaneTabIds.map((_, index) => index)
  const columns = herderGridColumns(visibleIndices.length, zoomed)
  const rows = Math.max(1, Math.ceil(visibleIndices.length / columns))
  const waitingCount = chats.filter((chat) => chat.bucket === 'attention').length
  const workingCount = chats.filter((chat) => chat.bucket === 'working').length

  return (
    <div
      ref={rootRef}
      data-herder-panes=""
      data-herder-modal-open={pickerOpen || helpOpen ? 'true' : undefined}
      className="relative flex h-full w-full min-h-0 flex-col bg-background"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
        <span
          className={cn(
            'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold',
            insertMode ? 'bg-amber-500/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'
          )}
        >
          {insertMode ? 'INSERT' : 'NORMAL'}
        </span>
        <span className="font-mono text-[11px] text-amber-300">{waitingCount} waiting</span>
        <span className="font-mono text-[11px] text-emerald-400">{workingCount} working</span>
        <span className="font-mono text-[11px] text-muted-foreground">{chats.length} chats</span>
        <span className="hidden truncate font-mono text-[10px] text-muted-foreground xl:inline">
          hjkl focus · Ctrl+hjkl jump · i type · Esc normal · z zoom · p swap · a add · x close · o
          open · ? help
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="xs" onClick={addPane} title="Add pane (a)">
            <Plus className="size-3.5" />
          </Button>
          {headerActions}
          <Button variant="ghost" size="icon-xs" onClick={onClose} title="Close (Esc / q)">
            <X className="size-3.5" />
          </Button>
        </div>
      </div>

      {effectivePaneTabIds.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
          No open agent chats across workspaces.
        </div>
      ) : (
        <div
          className="grid min-h-0 flex-1 gap-1.5 p-1.5"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`
          }}
        >
          {visibleIndices.map((index) => {
            const entry = chatsByTabId.get(effectivePaneTabIds[index] ?? '')
            if (!entry) {
              return null
            }
            return (
              <HerderPaneCard
                key={`${entry.tabId}-${index}`}
                entry={entry}
                index={index}
                isFocused={index === clampedFocusedIndex}
                zoomed={zoomed}
                canClose={effectivePaneTabIds.length > 1}
                registerRef={registerPaneRef}
                onFocus={setFocusedIndex}
                onSwap={handleSwapAt}
                onToggleZoom={handleToggleZoomAt}
                onReveal={revealPaneChat}
                onClose={closePane}
              />
            )
          })}
        </div>
      )}

      {pickerOpen ? (
        <HerderPickerOverlay
          chats={filteredPickerChats}
          query={pickerQuery}
          selectedIndex={pickerIndex}
          inputRef={pickerInputRef}
          onQueryChange={(value) => {
            setPickerQuery(value)
            setPickerIndex(0)
          }}
          onSelect={assignPickerChat}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}

      {helpOpen ? <HerderHelpOverlay onClose={() => setHelpOpen(false)} /> : null}
    </div>
  )
}
