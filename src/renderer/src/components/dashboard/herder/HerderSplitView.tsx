import { useCallback, useRef } from 'react'
import { cn } from '@/lib/class-names'
import type { DropZone, HerderLayoutNode, SplitDirection } from './herder-layout-tree'
import { HerderPaneCard, type HerderChatEntry } from './HerderPaneCard'

export type DragState = {
  sourceLeafId: string
  sourceLabel: string
  clientX: number
  clientY: number
  targetLeafId: string | null
  zone: DropZone | null
}

function dropZoneOverlayClass(zone: DropZone): string {
  switch (zone) {
    case 'left':
      return 'inset-y-1 left-1 w-[calc(50%-4px)]'
    case 'right':
      return 'inset-y-1 right-1 w-[calc(50%-4px)]'
    case 'top':
      return 'inset-x-1 top-1 h-[calc(50%-4px)]'
    case 'bottom':
      return 'inset-x-1 bottom-1 h-[calc(50%-4px)]'
    case 'center':
      return 'inset-2'
  }
}

function dropZoneLabel(zone: DropZone): string {
  switch (zone) {
    case 'left':
      return 'Split Left'
    case 'right':
      return 'Split Right'
    case 'top':
      return 'Split Top'
    case 'bottom':
      return 'Split Bottom'
    case 'center':
      return 'Swap Pane'
  }
}

type HerderSplitViewProps = {
  node: HerderLayoutNode
  leafIndexMap: ReadonlyMap<string, number>
  chatsByTabId: ReadonlyMap<string, HerderChatEntry>
  focusedLeafId: string | null
  zoomed: boolean
  canClose: boolean
  dragState: DragState | null
  registerLeafRef: (leafId: string, el: HTMLDivElement | null) => void
  onFocusLeaf: (leafId: string) => void
  onResizeSplit: (splitId: string, ratio: number) => void
  onSplitLeaf: (leafId: string, direction: SplitDirection) => void
  onSwapChat: (leafId: string) => void
  onToggleZoom: (leafId: string) => void
  onEqualize: () => void
  onReveal: (entry: HerderChatEntry) => void
  onCloseLeaf: (leafId: string) => void
  onStartDrag: (leafId: string, label: string, ev: React.PointerEvent) => void
}

export function HerderSplitView(props: HerderSplitViewProps): React.JSX.Element | null {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const { node, onResizeSplit } = props

  const handleDividerPointerDown = useCallback(
    (ev: React.PointerEvent, splitId: string, direction: SplitDirection) => {
      ev.preventDefault()
      ev.stopPropagation()
      const container = containerRef.current
      if (!container) {
        return
      }
      const rect = container.getBoundingClientRect()
      const onMove = (moveEvent: PointerEvent): void => {
        const nextRatio =
          direction === 'row'
            ? (moveEvent.clientX - rect.left) / Math.max(1, rect.width)
            : (moveEvent.clientY - rect.top) / Math.max(1, rect.height)
        onResizeSplit(splitId, nextRatio)
      }
      const onUp = (): void => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [onResizeSplit]
  )

  if (node.kind === 'leaf') {
    const entry = props.chatsByTabId.get(node.tabId)
    if (!entry) {
      return null
    }
    const index = props.leafIndexMap.get(node.id) ?? 0
    const isFocused = node.id === props.focusedLeafId
    const isDragSource = props.dragState?.sourceLeafId === node.id
    const dropZone =
      props.dragState && props.dragState.targetLeafId === node.id ? props.dragState.zone : null

    return (
      <div className="relative flex h-full w-full min-h-0 min-w-0">
        <HerderPaneCard
          leafId={node.id}
          entry={entry}
          index={index}
          isFocused={isFocused}
          isDimmed={!isFocused && !props.zoomed && props.leafIndexMap.size > 1}
          isDragSource={isDragSource}
          zoomed={props.zoomed}
          canClose={props.canClose}
          registerRef={props.registerLeafRef}
          onFocus={props.onFocusLeaf}
          onSplit={props.onSplitLeaf}
          onSwap={props.onSwapChat}
          onToggleZoom={props.onToggleZoom}
          onEqualize={props.onEqualize}
          onReveal={props.onReveal}
          onClose={props.onCloseLeaf}
          onStartDrag={props.onStartDrag}
        />
        {dropZone ? (
          <div
            className={cn(
              'pointer-events-none absolute z-30 flex items-center justify-center rounded-lg border-2 border-sky-400 bg-sky-500/20 backdrop-blur-[1px] transition-all duration-75',
              dropZoneOverlayClass(dropZone)
            )}
          >
            <span className="rounded bg-sky-500/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-white shadow">
              {dropZoneLabel(dropZone)}
            </span>
          </div>
        ) : null}
      </div>
    )
  }

  const isRow = node.direction === 'row'
  const firstPct = `${(node.ratio * 100).toFixed(3)}%`
  const secondPct = `${((1 - node.ratio) * 100).toFixed(3)}%`

  return (
    <div
      ref={containerRef}
      className={cn('flex h-full w-full min-h-0 min-w-0', isRow ? 'flex-row' : 'flex-col')}
    >
      <div
        className="flex min-h-0 min-w-0"
        style={isRow ? { width: firstPct, height: '100%' } : { height: firstPct, width: '100%' }}
      >
        <HerderSplitView {...props} node={node.first} />
      </div>
      <div
        role="separator"
        aria-orientation={isRow ? 'vertical' : 'horizontal'}
        onPointerDown={(ev) => handleDividerPointerDown(ev, node.id, node.direction)}
        onDoubleClick={() => onResizeSplit(node.id, 0.5)}
        title="Drag to resize · Double-click to reset 50/50"
        className={cn(
          'group relative z-10 flex shrink-0 items-center justify-center transition-colors hover:bg-sky-400/35',
          isRow ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize'
        )}
      >
        <div
          className={cn(
            'rounded-full bg-border transition-colors group-hover:bg-sky-400',
            isRow ? 'h-8 w-0.5' : 'h-0.5 w-8'
          )}
        />
      </div>
      <div
        className="flex min-h-0 min-w-0"
        style={isRow ? { width: secondPct, height: '100%' } : { height: secondPct, width: '100%' }}
      >
        <HerderSplitView {...props} node={node.second} />
      </div>
    </div>
  )
}
