import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  DashboardRevealAgentArgs,
  DashboardSnapshot
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import {
  findSpatialNeighborPane,
  isEditableElement,
  type VimDirection
} from './herder-pane-navigation'
import {
  buildDefaultTree,
  collectLeaves,
  createNodeId,
  equalizeTree,
  pruneInvalidLeaves,
  removeLeaf,
  replaceLeafTab,
  resizeSplit,
  splitLeaf,
  swapLeaves,
  type HerderLayoutNode,
  type SplitDirection
} from './herder-layout-tree'
import { adjustLeafSize } from './herder-layout-resize'
import type { HerderChatEntry } from './HerderPaneCard'
import { HerderHelpOverlay, HerderPickerOverlay } from './HerderOverlays'
import { HerderSplitView } from './HerderSplitView'
import { HerderTopBar } from './HerderTopBar'
import { focusComposerInPane, loadSavedTree, saveTree, scrollPaneBody } from './herder-pane-dom'
import { useHerderVimKeys, type HerderKeyMode } from './use-herder-vim-keys'
import { useHerderPaneDrag, useHerderWorkspaceChats } from './use-herder-workspace-chats'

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
  const { chats, chatsByTabId, validTabIds } = useHerderWorkspaceChats(snapshot)
  const [savedTree, setSavedTree] = useState<HerderLayoutNode | null>(() => loadSavedTree())
  const [userCustomized, setUserCustomized] = useState(() => loadSavedTree() !== null)
  const [focusedLeafId, setFocusedLeafId] = useState<string | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const [insertMode, setInsertMode] = useState(false)
  const [prefixActive, setPrefixActive] = useState(false)
  const [resizeActive, setResizeActive] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerIndex, setPickerIndex] = useState(0)
  const [helpOpen, setHelpOpen] = useState(false)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const pickerInputRef = useRef<HTMLInputElement | null>(null)
  const leafRefs = useRef(new Map<string, HTMLDivElement>())

  const registerLeafRef = useCallback((leafId: string, el: HTMLDivElement | null) => {
    if (el) {
      leafRefs.current.set(leafId, el)
    } else {
      leafRefs.current.delete(leafId)
    }
  }, [])

  const effectiveTree = useMemo(() => {
    if (userCustomized && savedTree) {
      const pruned = pruneInvalidLeaves(savedTree, validTabIds)
      if (pruned) {
        return pruned
      }
    }
    return buildDefaultTree(chats.map((c) => c.tabId))
  }, [userCustomized, savedTree, validTabIds, chats])

  const leaves = useMemo(() => collectLeaves(effectiveTree), [effectiveTree])
  const leafIndexMap = useMemo(
    () => new Map(leaves.map((leaf, index) => [leaf.id, index] as const)),
    [leaves]
  )
  const activeLeafId = useMemo(
    () =>
      focusedLeafId && leafIndexMap.has(focusedLeafId) ? focusedLeafId : (leaves[0]?.id ?? null),
    [focusedLeafId, leafIndexMap, leaves]
  )

  const commitTree = useCallback((nextTree: HerderLayoutNode | null) => {
    setUserCustomized(true)
    setSavedTree(nextTree)
    if (nextTree) {
      saveTree(nextTree)
    }
  }, [])

  const { dragState, startDrag } = useHerderPaneDrag({
    zoomed,
    leafCount: leaves.length,
    leafRefs,
    effectiveTree,
    onCommitTree: commitTree,
    onFocusLeaf: setFocusedLeafId
  })

  const findNeighborLeafId = useCallback(
    (direction: VimDirection): string | null => {
      if (!activeLeafId || leaves.length < 2) {
        return null
      }
      const rects = leaves
        .map((leaf, index) => {
          const el = leafRefs.current.get(leaf.id)
          if (!el) {
            return null
          }
          const rect = el.getBoundingClientRect()
          return { index, left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        })
        .filter((r): r is NonNullable<typeof r> => r !== null)
      const nextIdx = findSpatialNeighborPane(rects, leafIndexMap.get(activeLeafId) ?? 0, direction)
      return nextIdx !== null ? (leaves[nextIdx]?.id ?? null) : null
    },
    [activeLeafId, leaves, leafIndexMap]
  )

  const moveFocus = useCallback(
    (direction: VimDirection, keepInsert: boolean) => {
      if (zoomed) {
        return
      }
      const nextId = findNeighborLeafId(direction)
      if (!nextId) {
        return
      }
      setFocusedLeafId(nextId)
      if (keepInsert) {
        requestAnimationFrame(() => focusComposerInPane(leafRefs.current.get(nextId) ?? null))
      }
    },
    [zoomed, findNeighborLeafId]
  )

  const swapInDirection = useCallback(
    (direction: VimDirection) => {
      if (!effectiveTree || !activeLeafId || zoomed) {
        return
      }
      const neighborId = findNeighborLeafId(direction)
      if (!neighborId) {
        return
      }
      commitTree(swapLeaves(effectiveTree, activeLeafId, neighborId))
      setFocusedLeafId(neighborId)
    },
    [effectiveTree, activeLeafId, zoomed, findNeighborLeafId, commitTree]
  )

  const handleSplitLeaf = useCallback(
    (targetLeafId: string, direction: SplitDirection) => {
      if (!effectiveTree) {
        return
      }
      const used = new Set(leaves.map((l) => l.tabId))
      const nextChat = chats.find((c) => !used.has(c.tabId)) ?? chats[0]
      if (!nextChat) {
        return
      }
      const newLeafId = createNodeId('leaf')
      setZoomed(false)
      commitTree(
        splitLeaf(effectiveTree, targetLeafId, direction, nextChat.tabId, 'after', newLeafId)
      )
      setFocusedLeafId(newLeafId)
    },
    [effectiveTree, leaves, chats, commitTree]
  )

  const handleCloseLeaf = useCallback(
    (targetLeafId: string) => {
      if (!effectiveTree || leaves.length <= 1) {
        return
      }
      const nextTree = removeLeaf(effectiveTree, targetLeafId)
      setZoomed(false)
      commitTree(nextTree)
      if (targetLeafId === activeLeafId) {
        setFocusedLeafId(collectLeaves(nextTree)[0]?.id ?? null)
      }
    },
    [effectiveTree, leaves.length, activeLeafId, commitTree]
  )

  const openPickerFor = useCallback((leafId: string) => {
    setFocusedLeafId(leafId)
    setPickerQuery('')
    setPickerIndex(0)
    setPickerOpen(true)
    requestAnimationFrame(() => pickerInputRef.current?.focus())
  }, [])

  const filteredPickerChats = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    return q
      ? chats.filter(
          (chat) =>
            chat.worktreeName.toLowerCase().includes(q) ||
            chat.repoName.toLowerCase().includes(q) ||
            chat.agent.toLowerCase().includes(q)
        )
      : chats
  }, [chats, pickerQuery])

  const assignPickerChat = useCallback(
    (chat: HerderChatEntry | undefined) => {
      if (!chat || !effectiveTree || !activeLeafId) {
        return
      }
      commitTree(replaceLeafTab(effectiveTree, activeLeafId, chat.tabId))
      setPickerOpen(false)
      setPickerQuery('')
    },
    [effectiveTree, activeLeafId, commitTree]
  )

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
      for (const [leafId, el] of leafRefs.current.entries()) {
        if (el.contains(event.target as Node)) {
          setFocusedLeafId(leafId)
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
    paneCount: leaves.length,
    prefixActive,
    resizeActive,
    onSetPrefix: setPrefixActive,
    onSetResize: setResizeActive,
    onCloseHelp: () => setHelpOpen(false),
    onOpenHelp: () => setHelpOpen(true),
    onClosePicker: () => setPickerOpen(false),
    onOpenPicker: () => activeLeafId && openPickerFor(activeLeafId),
    onMovePicker: (delta) =>
      setPickerIndex((i) => Math.max(0, Math.min(filteredPickerChats.length - 1, i + delta))),
    onConfirmPicker: () => assignPickerChat(filteredPickerChats[pickerIndex]),
    onMoveFocus: moveFocus,
    onSwapDirection: swapInDirection,
    onResizeDirection: (dir) =>
      effectiveTree && activeLeafId && commitTree(adjustLeafSize(effectiveTree, activeLeafId, dir)),
    onSelectPane: (idx) => {
      const target = leaves[idx]
      if (target) {
        setFocusedLeafId(target.id)
      }
    },
    onFocusComposer: () =>
      activeLeafId && focusComposerInPane(leafRefs.current.get(activeLeafId) ?? null),
    onExitInsert: () => setInsertMode(false),
    onToggleZoom: () => setZoomed((z) => !z),
    onSplit: (dir) => activeLeafId && handleSplitLeaf(activeLeafId, dir),
    onEqualize: () => effectiveTree && commitTree(equalizeTree(effectiveTree)),
    onClosePane: () => activeLeafId && handleCloseLeaf(activeLeafId),
    onRevealPane: () => {
      const activeLeaf = leaves.find((l) => l.id === activeLeafId)
      if (activeLeaf) {
        revealPaneChat(chatsByTabId.get(activeLeaf.tabId))
      }
    },
    onScroll: (mode) =>
      activeLeafId && scrollPaneBody(leafRefs.current.get(activeLeafId) ?? null, mode),
    onCloseOverlay: onClose
  })

  const activeMode: HerderKeyMode = resizeActive
    ? 'RESIZE'
    : prefixActive
      ? 'PREFIX'
      : insertMode
        ? 'INSERT'
        : 'NORMAL'
  const renderedTree =
    (zoomed && activeLeafId ? leaves.find((l) => l.id === activeLeafId) : null) ?? effectiveTree
  const waitingCount = chats.filter((chat) => chat.bucket === 'attention').length
  const workingCount = chats.filter((chat) => chat.bucket === 'working').length

  return (
    <div
      ref={rootRef}
      data-herder-panes=""
      data-herder-modal-open={
        pickerOpen || helpOpen || resizeActive || prefixActive ? 'true' : undefined
      }
      className="relative flex h-full w-full min-h-0 flex-col bg-background"
    >
      <HerderTopBar
        activeMode={activeMode}
        waitingCount={waitingCount}
        workingCount={workingCount}
        totalCount={chats.length}
        headerActions={headerActions}
        onSplitRight={() => activeLeafId && handleSplitLeaf(activeLeafId, 'row')}
        onSplitDown={() => activeLeafId && handleSplitLeaf(activeLeafId, 'col')}
        onEqualize={() => effectiveTree && commitTree(equalizeTree(effectiveTree))}
        onClose={onClose}
      />

      {!renderedTree ? (
        <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
          No open agent chats across workspaces.
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 p-1.5">
          <HerderSplitView
            node={renderedTree}
            leafIndexMap={leafIndexMap}
            chatsByTabId={chatsByTabId}
            focusedLeafId={activeLeafId}
            zoomed={zoomed}
            canClose={leaves.length > 1}
            dragState={dragState}
            registerLeafRef={registerLeafRef}
            onFocusLeaf={setFocusedLeafId}
            onResizeSplit={(splitId, ratio) =>
              effectiveTree && commitTree(resizeSplit(effectiveTree, splitId, ratio))
            }
            onSplitLeaf={handleSplitLeaf}
            onSwapChat={openPickerFor}
            onToggleZoom={(leafId) => {
              setFocusedLeafId(leafId)
              setZoomed((z) => !z)
            }}
            onEqualize={() => effectiveTree && commitTree(equalizeTree(effectiveTree))}
            onReveal={revealPaneChat}
            onCloseLeaf={handleCloseLeaf}
            onStartDrag={startDrag}
          />
        </div>
      )}

      {dragState ? (
        <div
          className="pointer-events-none fixed z-50 rounded-md border border-sky-400 bg-card/95 px-2.5 py-1 font-mono text-xs text-foreground shadow-xl"
          style={{ left: dragState.clientX + 12, top: dragState.clientY + 12 }}
        >
          {dragState.sourceLabel}
        </div>
      ) : null}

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
