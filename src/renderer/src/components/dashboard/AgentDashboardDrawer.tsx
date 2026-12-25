import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import type { AgentSubjectReadIntent } from '@/attention/agent-subject-read-actions'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { revealDashboardAgent } from './navigation/reveal-dashboard-agent'
import { AgentKanbanBoard } from './board/AgentKanbanBoard'
import { AgentHerderPanes } from './herder/AgentHerderPanes'
import { isEditableElement } from './herder/herder-pane-navigation'
import { Button } from '@/components/ui/button'
import { LayoutGrid, Columns3 } from 'lucide-react'
import { isXtermHelperTextarea } from '../terminal-pane/input/focus/regular-terminal-focus-ownership'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import type { DashboardRevealAgentArgs as AgentRevealArgs } from '../../../../shared/agent-status/presentation/dashboard-snapshot'
import {
  isWorkspaceBoardKeepOpenTarget,
  useWorkspaceKanbanOutsideDismiss
} from '../sidebar/workspace-board/surface/use-workspace-kanban-outside-dismiss'
import { trackWorkspaceBoardBounds } from '../sidebar/workspace-board/surface/workspace-board-sheet-bounds'
import {
  STATUS_BAR_RESERVE_HEIGHT,
  WORKSPACE_TOP_CHROME_HEIGHT
} from '../../app-shell/chrome/workspace-chrome-metrics'
import { AgentDashboardSettingsMenu } from './settings/AgentDashboardSettingsMenu'
import { useLiveDashboardSnapshot } from './snapshot/useLiveDashboardSnapshot'
import { useAgentDashboardTelemetry } from './board/use-agent-dashboard-telemetry'
import { useTranslate } from '@/i18n/use-translate'
import { resolveSidebarDrawerLeftEdge } from '@/components/sidebar/chrome/sidebar-drawer-left-edge'
import { selectAppRailWidth, selectWorkspaceListOpen } from '@/components/app-rail/app-rail-layout'
import { appStoreActions } from '@/store/actions'

// Nested interactive overlays own Escape before the companion sheet; exclude the sheet’s own role=dialog marker.
const AGENT_BOARD_ESCAPE_BLOCKING_OVERLAY_SELECTOR = [
  '[data-slot="dropdown-menu-content"][data-state="open"]',
  '[data-slot="context-menu-content"][data-state="open"]',
  '[data-slot="popover-content"][data-state="open"]',
  '[role="dialog"][data-state="open"]:not([data-agent-dashboard-sheet])',
  '[role="alertdialog"][data-state="open"]',
  '[role="menu"][data-state="open"]',
  '[role="listbox"][data-state="open"]'
].join(', ')

/** Mount only while open to keep live snapshot derivation off the closed path. */
const DASHBOARD_VIEW_STORAGE_KEY = 'orca.dashboard.viewMode.v1'

type DashboardViewMode = 'panes' | 'kanban'

function loadDashboardViewMode(): DashboardViewMode {
  try {
    return window.localStorage.getItem(DASHBOARD_VIEW_STORAGE_KEY) === 'kanban' ? 'kanban' : 'panes'
  } catch {
    return 'panes'
  }
}

function AgentDashboardDrawerBody({
  onClose,
  onFocusHandoff,
  onMenuOpenChange
}: {
  onClose: () => void
  onFocusHandoff: () => void
  onMenuOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const snapshot = useLiveDashboardSnapshot()
  const [viewMode, setViewMode] = useState<DashboardViewMode>(loadDashboardViewMode)
  useAgentDashboardTelemetry('in_window')

  const selectViewMode = useCallback((next: DashboardViewMode) => {
    setViewMode(next)
    try {
      window.localStorage.setItem(DASHBOARD_VIEW_STORAGE_KEY, next)
    } catch {
      void 0
    }
  }, [])

  const handleAckAgent = useCallback((paneKey: string, intent: AgentSubjectReadIntent) => {
    useAppStore.getState().acknowledgeAgents([paneKey], undefined, intent)
  }, [])
  const handleRevealAgent = useCallback(
    (args: AgentRevealArgs) => {
      if (revealDashboardAgent(args)) {
        onFocusHandoff()
      } else {
        onClose()
      }
    },
    [onClose, onFocusHandoff]
  )

  const handleSwitchToPopout = useCallback(() => {
    onFocusHandoff()
    void window.api.dashboard.openPopout?.()
  }, [onFocusHandoff])

  const modeSwitcher = (
    <div className="flex items-center gap-0.5 rounded-md border border-border bg-muted/40 p-0.5">
      <Button
        variant={viewMode === 'panes' ? 'secondary' : 'ghost'}
        size="xs"
        className="h-6 gap-1 px-2 text-[11px]"
        onClick={() => selectViewMode('panes')}
      >
        <LayoutGrid className="size-3" />
        Panes
      </Button>
      <Button
        variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
        size="xs"
        className="h-6 gap-1 px-2 text-[11px]"
        onClick={() => selectViewMode('kanban')}
      >
        <Columns3 className="size-3" />
        Board
      </Button>
    </div>
  )

  const settingsMenu = (
    <AgentDashboardSettingsMenu
      onSwitchToPopout={handleSwitchToPopout}
      onOpenChange={onMenuOpenChange}
    />
  )

  if (viewMode === 'panes') {
    return (
      <AgentHerderPanes
        snapshot={snapshot}
        onRevealAgent={handleRevealAgent}
        onClose={onClose}
        headerActions={
          <>
            {modeSwitcher}
            {settingsMenu}
          </>
        }
      />
    )
  }

  return (
    <AgentKanbanBoard
      snapshot={snapshot}
      containerClassName="h-full w-full bg-transparent"
      onAckAgent={handleAckAgent}
      onRevealAgent={handleRevealAgent}
      onBrowserForeground={onFocusHandoff}
      onClose={onClose}
      headerActions={
        <>
          {modeSwitcher}
          {settingsMenu}
        </>
      }
    />
  )
}

type AgentDashboardDrawerProps = {
  leftSidebarStyle?: React.CSSProperties
  statusBarVisible: boolean
}

/** Share the pop-out board in a non-modal sidebar companion sheet, leaving the rest of the app interactive. */
export function AgentDashboardDrawer({
  leftSidebarStyle,
  statusBarVisible
}: AgentDashboardDrawerProps): React.JSX.Element {
  const t = useTranslate()
  const open = useAppStoreKey('agentDashboardDrawerOpen')
  const setOpen = appStoreActions.setAgentDashboardDrawerOpen
  const sidebarOpen = useAppStore(selectWorkspaceListOpen)
  const sidebarWidth = useAppStoreKey('sidebarWidth')
  const [menuOpen, setMenuOpen] = useState(false)
  const boardRef = useRef<HTMLDivElement | null>(null)
  const focusReturnRef = useRef<{ opener: HTMLElement | null; handoff: boolean }>({
    opener: null,
    handoff: false
  })

  // Capture per open transition: a reopen during the exit animation reuses the Sheet without open autofocus.
  useLayoutEffect(() => {
    if (!open) {
      return
    }
    const focusReturn = focusReturnRef.current
    focusReturn.handoff = false
    const active = document.activeElement
    if (!boardRef.current?.closest('[data-slot="sheet-content"]')?.contains(active)) {
      focusReturn.opener = active instanceof HTMLElement && active !== document.body ? active : null
    }
  }, [open])

  // No Radix trigger exists for this store-driven drawer, so return focus only when unmount dropped it to body.
  const handleCloseAutoFocus = useCallback((event: Event) => {
    event.preventDefault()
    const { opener, handoff } = focusReturnRef.current
    if (!handoff && (!document.activeElement || document.activeElement === document.body)) {
      opener?.focus({ preventScroll: true })
    }
  }, [])
  // Radix does not report close for unmounted menus; reset or the next drawer open could block outside dismissal.
  const close = useCallback(() => {
    setMenuOpen(false)
    setOpen(false)
  }, [setOpen])
  // Outside dismissal, agent reveal and pop-out move focus themselves.
  const closeForFocusHandoff = useCallback(() => {
    focusReturnRef.current.handoff = true
    close()
  }, [close])
  // Store-driven closes bypass close(); clear menu state for sidebar collapse and workspace-board exclusivity too.
  if (!open && menuOpen) {
    setMenuOpen(false)
  }
  const handleSheetOpenChange = useCallback(
    (nextOpen: boolean) => {
      // Radix can request coordinate-free dismissal; allow only the drawer’s guarded Escape/outside/close paths.
      if (nextOpen) {
        setOpen(true)
      }
    },
    [setOpen]
  )
  useWorkspaceKanbanOutsideDismiss({
    open,
    boardRef,
    preserveOpenForMenu: menuOpen,
    onOpenChange: closeForFocusHandoff
  })

  useEffect(() => {
    if (!open) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || isImeOwnedKeyboardEvent(event)) {
        return
      }
      if (document.querySelector(AGENT_BOARD_ESCAPE_BLOCKING_OVERLAY_SELECTOR)) {
        return
      }
      if (
        document.querySelector('[data-herder-modal-open="true"]') ||
        (event.target instanceof HTMLElement &&
          event.target.closest('[data-herder-panes]') &&
          isEditableElement(event.target))
      ) {
        return
      }
      event.preventDefault()
      // xterm ignores defaultPrevented; stop only its Escape so other targets keep theirs (rename/drag cancel).
      if (isXtermHelperTextarea(event.target)) {
        event.stopPropagation()
      }
      close()
    }
    // The non-modal drawer must hear Escape even when focus is outside it.
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [close, open])

  const railWidth = useAppStore(selectAppRailWidth)
  const { left: drawerLeft, leftCss: drawerLeftCss } = resolveSidebarDrawerLeftEdge({
    sidebarOpen,
    sidebarWidth,
    railWidth
  })
  // Reserve the same status-row space as App so the portal cannot cover its controls.
  const drawerBottom = `${statusBarVisible ? STATUS_BAR_RESERVE_HEIGHT : 0}px`

  const guardSidebarInteraction = (
    event: CustomEvent<{ originalEvent: PointerEvent | FocusEvent }>
  ): void => {
    const originalEvent = event.detail.originalEvent
    if (menuOpen || isWorkspaceBoardKeepOpenTarget(originalEvent.target)) {
      // The first outside click dismisses the board menu only.
      event.preventDefault()
      return
    }
    const liveDrawerLeft =
      boardRef.current?.closest<HTMLElement>('[data-slot="sheet-content"]')?.getBoundingClientRect()
        .left ?? drawerLeft
    const pointerX =
      'clientX' in originalEvent && typeof originalEvent.clientX === 'number'
        ? originalEvent.clientX
        : null
    if (pointerX !== null && pointerX < liveDrawerLeft) {
      // Why: keep the workspace sidebar interactive while the companion board stays open.
      event.preventDefault()
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleSheetOpenChange} modal={false}>
      <SheetContent
        side="left"
        showCloseButton={false}
        ref={trackWorkspaceBoardBounds}
        aria-describedby={undefined}
        className="workspace-kanban-sheet-content bg-worktree-sidebar p-0 sm:max-w-none"
        overlayStyle={{
          top: WORKSPACE_TOP_CHROME_HEIGHT,
          bottom: drawerBottom,
          left: drawerLeftCss,
          pointerEvents: 'none'
        }}
        style={{
          ...leftSidebarStyle,
          // Why: the board is a companion to the workspace sidebar, so it
          // expands from the sidebar edge instead of covering the sidebar.
          left: drawerLeftCss,
          top: WORKSPACE_TOP_CHROME_HEIGHT,
          bottom: drawerBottom,
          height: 'auto',
          width: `calc(100vw - ${drawerLeftCss})`
        }}
        data-agent-dashboard-sheet=""
        onOpenAutoFocus={(event) => {
          // Suppress default header focus, which reveals hover-style affordances without a pointer.
          event.preventDefault()
        }}
        onCloseAutoFocus={handleCloseAutoFocus}
        onPointerDownOutside={guardSidebarInteraction}
        onInteractOutside={guardSidebarInteraction}
      >
        <SheetTitle className="sr-only">{t('dashboardPopout.title', 'Agents')}</SheetTitle>
        {/* Closed SheetContent unmounts the live snapshot body, avoiding closed-path derivation. */}
        <div ref={boardRef} className="flex min-h-0 flex-1 flex-col">
          <AgentDashboardDrawerBody
            onClose={close}
            onFocusHandoff={closeForFocusHandoff}
            onMenuOpenChange={setMenuOpen}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
