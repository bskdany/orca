import { memo, Suspense, useMemo } from 'react'
import {
  Columns2,
  ExternalLink,
  GripVertical,
  Maximize2,
  Minimize2,
  RefreshCw,
  Rows2,
  X
} from 'lucide-react'
import { lazyWithRetry as lazy } from '@/app-shell/startup/lazy-with-retry'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import type { Tab } from '../../../../../shared/workspace-layout/tab-groups/tab-types'
import type {
  DashboardBucket,
  DashboardCard
} from '../../../../../shared/agent-status/presentation/dashboard-snapshot'
import {
  structuredAgentSessionOwnerForTab,
  structuredAgentSessionTargetForHost
} from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import { NativeChatViewTabContext } from '../../native-chat/pane/ownership/native-chat-view-memory'
import { NativeChatPaneLifetime } from '../../native-chat/pane/ownership/native-chat-pane-lifetime'
import { NativeChatHostOutageOwner } from '../../native-chat/host-access/native-chat-host-outage-owner'
import { NativeChatComposerEditorOwner } from '../../native-chat/composer/editor/native-chat-composer-editor-owner'
import type { SplitDirection } from './herder-layout-tree'

const NativeChatView = lazy(() => import('../../native-chat/NativeChatView'))

export type StructuredChatTab = Tab & {
  contentType: 'agent-session'
  agentSessionAgent: NonNullable<Tab['agentSessionAgent']>
}

export type HerderChatEntry = {
  tabId: string
  tab: StructuredChatTab
  worktreeId: string
  worktreeName: string
  repoName: string
  agent: StructuredChatTab['agentSessionAgent']
  bucket: DashboardBucket
  stateChangedAt: number
  card: DashboardCard | null
}

export function statusDotClass(bucket: DashboardBucket): string {
  switch (bucket) {
    case 'attention':
      return 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
    case 'working':
      return 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]'
    case 'done':
      return 'bg-sky-400/70'
    case 'idle':
      return 'bg-muted-foreground/45'
  }
}

export function statusLabel(bucket: DashboardBucket): string {
  switch (bucket) {
    case 'attention':
      return 'WAITING'
    case 'working':
      return 'WORKING'
    case 'done':
      return 'DONE'
    case 'idle':
      return 'IDLE'
  }
}

const HerderChatSlot = memo(function HerderChatSlot({
  tab,
  isFocused
}: {
  tab: StructuredChatTab
  isFocused: boolean
}): React.JSX.Element {
  const owner = useAppStore((state) => structuredAgentSessionOwnerForTab(state, tab))
  const target = useMemo(() => structuredAgentSessionTargetForHost(owner), [owner])
  const viewTab = useMemo(
    () => ({ tabId: tab.id, worktreeId: tab.worktreeId, conversation: `${owner}:${tab.entityId}` }),
    [tab.id, tab.worktreeId, owner, tab.entityId]
  )

  if (!target) {
    return (
      <div className="flex flex-1 items-center justify-center p-4 text-xs text-muted-foreground">
        Connecting to chat host…
      </div>
    )
  }

  return (
    <NativeChatViewTabContext value={viewTab}>
      <NativeChatPaneLifetime key={`${owner}:${tab.entityId}`} isVisible={true}>
        <NativeChatHostOutageOwner target={target}>
          <NativeChatComposerEditorOwner>
            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
                  Loading chat…
                </div>
              }
            >
              <NativeChatView
                mode="structured"
                tabId={tab.id}
                groupId={tab.groupId}
                sessionId={tab.entityId}
                agent={tab.agentSessionAgent}
                isVisible={true}
                isFocusedGroup={isFocused}
                target={target}
              />
            </Suspense>
          </NativeChatComposerEditorOwner>
        </NativeChatHostOutageOwner>
      </NativeChatPaneLifetime>
    </NativeChatViewTabContext>
  )
})

export const HerderPaneCard = memo(function HerderPaneCard({
  leafId,
  entry,
  index,
  isFocused,
  isDimmed,
  isDragSource,
  zoomed,
  canClose,
  registerRef,
  onFocus,
  onSplit,
  onSwap,
  onToggleZoom,
  onEqualize,
  onReveal,
  onClose,
  onStartDrag
}: {
  leafId: string
  entry: HerderChatEntry
  index: number
  isFocused: boolean
  isDimmed: boolean
  isDragSource: boolean
  zoomed: boolean
  canClose: boolean
  registerRef: (leafId: string, el: HTMLDivElement | null) => void
  onFocus: (leafId: string) => void
  onSplit: (leafId: string, direction: SplitDirection) => void
  onSwap: (leafId: string) => void
  onToggleZoom: (leafId: string) => void
  onEqualize: () => void
  onReveal: (entry: HerderChatEntry) => void
  onClose: (leafId: string) => void
  onStartDrag: (leafId: string, label: string, ev: React.PointerEvent) => void
}): React.JSX.Element {
  const isWaiting = entry.bucket === 'attention'
  return (
    <div
      ref={(el) => registerRef(leafId, el)}
      data-herder-pane-id={leafId}
      data-herder-pane-index={index}
      data-herder-pane-focused={isFocused ? 'true' : undefined}
      onMouseDown={() => onFocus(leafId)}
      className={cn(
        'flex h-full w-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border bg-card transition-opacity duration-100',
        isFocused && isWaiting && 'border-amber-400 ring-1 ring-amber-400/45',
        isFocused && !isWaiting && 'border-sky-400 ring-1 ring-sky-400/40',
        !isFocused && isWaiting && 'border-amber-400/50',
        !isFocused && !isWaiting && 'border-border',
        isDimmed && !isDragSource && 'opacity-90',
        isDragSource && 'opacity-45'
      )}
    >
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            onPointerDown={(ev) => {
              if (ev.button !== 0 || (ev.target as HTMLElement).closest('button')) {
                return
              }
              onStartDrag(leafId, entry.worktreeName, ev)
            }}
            className="flex shrink-0 cursor-grab select-none items-center gap-1.5 border-b border-border bg-muted/40 px-2 py-1 text-xs active:cursor-grabbing"
          >
            <GripVertical className="size-3 shrink-0 text-muted-foreground/60" />
            <span
              className={cn(
                'rounded border px-1 font-mono text-[10px] font-semibold',
                isFocused ? 'border-sky-400 text-sky-300' : 'border-border text-muted-foreground'
              )}
            >
              {index + 1}
            </span>
            <span className={cn('size-2 shrink-0 rounded-full', statusDotClass(entry.bucket))} />
            <span className="min-w-0 flex-1 truncate font-medium" title={entry.worktreeName}>
              {entry.worktreeName}
            </span>
            <span className="shrink-0 rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground">
              {entry.agent}
            </span>
            <span
              className={cn(
                'shrink-0 rounded px-1 py-0.5 font-mono text-[10px]',
                isWaiting ? 'bg-amber-500/20 text-amber-300' : 'bg-muted text-muted-foreground'
              )}
            >
              {statusLabel(entry.bucket)}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(ev) => {
                ev.stopPropagation()
                onSplit(leafId, 'row')
              }}
              title="Split right (⌥v)"
            >
              <Columns2 className="size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(ev) => {
                ev.stopPropagation()
                onSplit(leafId, 'col')
              }}
              title="Split down (⌥-)"
            >
              <Rows2 className="size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(ev) => {
                ev.stopPropagation()
                onSwap(leafId)
              }}
              title="Swap chat (⌥p)"
            >
              <RefreshCw className="size-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(ev) => {
                ev.stopPropagation()
                onToggleZoom(leafId)
              }}
              title="Zoom pane (⌥z)"
            >
              {zoomed ? <Minimize2 className="size-3" /> : <Maximize2 className="size-3" />}
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(ev) => {
                ev.stopPropagation()
                onReveal(entry)
              }}
              title="Open workspace (o)"
            >
              <ExternalLink className="size-3" />
            </Button>
            {canClose ? (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={(ev) => {
                  ev.stopPropagation()
                  onClose(leafId)
                }}
                title="Close pane (⌥x)"
              >
                <X className="size-3" />
              </Button>
            ) : null}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={() => onSplit(leafId, 'row')}>
            Split Right (⌥v)
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => onSplit(leafId, 'col')}>Split Down (⌥-)</ContextMenuItem>
          <ContextMenuItem onSelect={() => onSwap(leafId)}>Swap Chat… (⌥p)</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => onToggleZoom(leafId)}>
            {zoomed ? 'Unzoom Pane (⌥z)' : 'Zoom Pane (⌥z)'}
          </ContextMenuItem>
          <ContextMenuItem onSelect={onEqualize}>Equalize Sizes (⌥=)</ContextMenuItem>
          <ContextMenuItem onSelect={() => onReveal(entry)}>Open Workspace (o)</ContextMenuItem>
          {canClose ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={() => onClose(leafId)}>Close Pane (⌥x)</ContextMenuItem>
            </>
          ) : null}
        </ContextMenuContent>
      </ContextMenu>
      <div className="relative flex min-h-0 flex-1">
        <HerderChatSlot tab={entry.tab} isFocused={isFocused} />
      </div>
    </div>
  )
})
