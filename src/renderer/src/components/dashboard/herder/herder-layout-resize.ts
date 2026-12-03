import type { VimDirection } from './herder-pane-navigation'
import {
  clampRatio,
  type DropZone,
  type HerderLayoutNode,
  type SplitDirection
} from './herder-layout-tree'

function containsLeaf(node: HerderLayoutNode, leafId: string): boolean {
  if (node.kind === 'leaf') {
    return node.id === leafId
  }
  return containsLeaf(node.first, leafId) || containsLeaf(node.second, leafId)
}

export function adjustLeafSize(
  tree: HerderLayoutNode,
  leafId: string,
  direction: VimDirection,
  step: number = 0.05
): HerderLayoutNode {
  const axis: SplitDirection = direction === 'h' || direction === 'l' ? 'row' : 'col'
  const delta = direction === 'l' || direction === 'j' ? step : -step

  const findDeepestSplit = (
    node: HerderLayoutNode
  ): { splitId: string; inFirst: boolean } | null => {
    if (node.kind === 'leaf') {
      return null
    }
    const inFirst = containsLeaf(node.first, leafId)
    const inSecond = !inFirst && containsLeaf(node.second, leafId)
    if (!inFirst && !inSecond) {
      return null
    }
    const childResult = findDeepestSplit(inFirst ? node.first : node.second)
    if (childResult) {
      return childResult
    }
    return node.direction === axis ? { splitId: node.id, inFirst } : null
  }

  const match = findDeepestSplit(tree)
  if (!match) {
    return tree
  }
  const apply = (node: HerderLayoutNode): HerderLayoutNode => {
    if (node.kind === 'leaf') {
      return node
    }
    if (node.id === match.splitId) {
      return { ...node, ratio: clampRatio(node.ratio + delta) }
    }
    return { ...node, first: apply(node.first), second: apply(node.second) }
  }
  return apply(tree)
}

export function detectDropZone(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): DropZone {
  if (rect.width <= 0 || rect.height <= 0) {
    return 'center'
  }
  const rx = (clientX - rect.left) / rect.width
  const ry = (clientY - rect.top) / rect.height
  if (rx < 0.25) {
    return 'left'
  }
  if (rx > 0.75) {
    return 'right'
  }
  if (ry < 0.25) {
    return 'top'
  }
  if (ry > 0.75) {
    return 'bottom'
  }
  return 'center'
}
