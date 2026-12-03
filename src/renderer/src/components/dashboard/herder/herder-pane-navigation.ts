export type VimDirection = 'h' | 'j' | 'k' | 'l'

export type PaneRect = {
  index: number
  left: number
  top: number
  width: number
  height: number
}

export type HerderChatPriorityItem = {
  tabId: string
  bucket: 'attention' | 'working' | 'done' | 'idle'
  stateChangedAt: number
}

const BUCKET_RANK: Record<HerderChatPriorityItem['bucket'], number> = {
  attention: 0,
  working: 1,
  done: 2,
  idle: 3
}

export function sortHerderChats<T extends HerderChatPriorityItem>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const rankDiff = BUCKET_RANK[a.bucket] - BUCKET_RANK[b.bucket]
    if (rankDiff !== 0) {
      return rankDiff
    }
    return b.stateChangedAt - a.stateChangedAt
  })
}

export function herderGridColumns(paneCount: number, zoomed: boolean): number {
  if (zoomed || paneCount <= 1) {
    return 1
  }
  if (paneCount <= 4) {
    return 2
  }
  return 3
}

export function findSpatialNeighborPane(
  panes: readonly PaneRect[],
  currentIndex: number,
  direction: VimDirection
): number | null {
  const current = panes.find((pane) => pane.index === currentIndex)
  if (!current || panes.length < 2) {
    return null
  }
  const cx = current.left + current.width / 2
  const cy = current.top + current.height / 2
  let bestIndex: number | null = null
  let bestScore = Number.POSITIVE_INFINITY

  for (const pane of panes) {
    if (pane.index === currentIndex) {
      continue
    }
    const px = pane.left + pane.width / 2
    const py = pane.top + pane.height / 2
    const dx = px - cx
    const dy = py - cy

    const inDirection =
      (direction === 'h' && dx < -10) ||
      (direction === 'l' && dx > 10) ||
      (direction === 'k' && dy < -10) ||
      (direction === 'j' && dy > 10)

    if (!inDirection) {
      continue
    }

    const isHorizontal = direction === 'h' || direction === 'l'
    const primary = isHorizontal ? Math.abs(dx) : Math.abs(dy)
    const cross = isHorizontal ? Math.abs(dy) : Math.abs(dx)
    const score = primary + cross * 2.5
    if (score < bestScore) {
      bestScore = score
      bestIndex = pane.index
    }
  }

  return bestIndex
}

export function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  if (target.isContentEditable) {
    return true
  }
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}
