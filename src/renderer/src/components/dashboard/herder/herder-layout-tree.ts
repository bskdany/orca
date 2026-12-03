export type SplitDirection = 'row' | 'col'
export type DropZone = 'left' | 'right' | 'top' | 'bottom' | 'center'

export type HerderLeafNode = {
  kind: 'leaf'
  id: string
  tabId: string
}

export type HerderSplitNode = {
  kind: 'split'
  id: string
  direction: SplitDirection
  ratio: number
  first: HerderLayoutNode
  second: HerderLayoutNode
}

export type HerderLayoutNode = HerderLeafNode | HerderSplitNode

let nextNodeSeq = 1

export function createNodeId(prefix: 'leaf' | 'split'): string {
  nextNodeSeq += 1
  return `${prefix}-${Date.now().toString(36)}-${nextNodeSeq}`
}

export function clampRatio(ratio: number): number {
  return Math.max(0.15, Math.min(0.85, ratio))
}

export function collectLeaves(node: HerderLayoutNode | null): HerderLeafNode[] {
  if (!node) {
    return []
  }
  if (node.kind === 'leaf') {
    return [node]
  }
  return [...collectLeaves(node.first), ...collectLeaves(node.second)]
}

export function buildDefaultTree(tabIds: readonly string[]): HerderLayoutNode | null {
  const ids = tabIds.slice(0, 4)
  if (ids.length === 0) {
    return null
  }
  const leaf = (tabId: string): HerderLeafNode => ({
    kind: 'leaf',
    id: createNodeId('leaf'),
    tabId
  })
  if (ids.length === 1) {
    return leaf(ids[0])
  }
  if (ids.length === 2) {
    return {
      kind: 'split',
      id: createNodeId('split'),
      direction: 'row',
      ratio: 0.5,
      first: leaf(ids[0]),
      second: leaf(ids[1])
    }
  }
  if (ids.length === 3) {
    return {
      kind: 'split',
      id: createNodeId('split'),
      direction: 'row',
      ratio: 0.5,
      first: leaf(ids[0]),
      second: {
        kind: 'split',
        id: createNodeId('split'),
        direction: 'col',
        ratio: 0.5,
        first: leaf(ids[1]),
        second: leaf(ids[2])
      }
    }
  }
  return {
    kind: 'split',
    id: createNodeId('split'),
    direction: 'col',
    ratio: 0.5,
    first: {
      kind: 'split',
      id: createNodeId('split'),
      direction: 'row',
      ratio: 0.5,
      first: leaf(ids[0]),
      second: leaf(ids[1])
    },
    second: {
      kind: 'split',
      id: createNodeId('split'),
      direction: 'row',
      ratio: 0.5,
      first: leaf(ids[2]),
      second: leaf(ids[3])
    }
  }
}

export function pruneInvalidLeaves(
  node: HerderLayoutNode | null,
  validTabIds: ReadonlySet<string>
): HerderLayoutNode | null {
  if (!node) {
    return null
  }
  if (node.kind === 'leaf') {
    return validTabIds.has(node.tabId) ? node : null
  }
  const first = pruneInvalidLeaves(node.first, validTabIds)
  const second = pruneInvalidLeaves(node.second, validTabIds)
  if (!first && !second) {
    return null
  }
  if (!first) {
    return second
  }
  if (!second) {
    return first
  }
  if (first === node.first && second === node.second) {
    return node
  }
  return { ...node, first, second }
}

export function splitLeaf(
  node: HerderLayoutNode,
  targetLeafId: string,
  direction: SplitDirection,
  newTabId: string,
  place: 'before' | 'after' = 'after',
  newLeafId: string = createNodeId('leaf')
): HerderLayoutNode {
  if (node.kind === 'leaf') {
    if (node.id !== targetLeafId) {
      return node
    }
    const created: HerderLeafNode = { kind: 'leaf', id: newLeafId, tabId: newTabId }
    return {
      kind: 'split',
      id: createNodeId('split'),
      direction,
      ratio: 0.5,
      first: place === 'before' ? created : node,
      second: place === 'before' ? node : created
    }
  }
  const first = splitLeaf(node.first, targetLeafId, direction, newTabId, place, newLeafId)
  const second = splitLeaf(node.second, targetLeafId, direction, newTabId, place, newLeafId)
  if (first === node.first && second === node.second) {
    return node
  }
  return { ...node, first, second }
}

export function removeLeaf(node: HerderLayoutNode, targetLeafId: string): HerderLayoutNode | null {
  if (node.kind === 'leaf') {
    return node.id === targetLeafId ? null : node
  }
  const first = removeLeaf(node.first, targetLeafId)
  const second = removeLeaf(node.second, targetLeafId)
  if (!first && !second) {
    return null
  }
  if (!first) {
    return second
  }
  if (!second) {
    return first
  }
  if (first === node.first && second === node.second) {
    return node
  }
  return { ...node, first, second }
}

export function replaceLeafTab(
  node: HerderLayoutNode,
  targetLeafId: string,
  nextTabId: string
): HerderLayoutNode {
  if (node.kind === 'leaf') {
    return node.id === targetLeafId ? { ...node, tabId: nextTabId } : node
  }
  const first = replaceLeafTab(node.first, targetLeafId, nextTabId)
  const second = replaceLeafTab(node.second, targetLeafId, nextTabId)
  if (first === node.first && second === node.second) {
    return node
  }
  return { ...node, first, second }
}

export function swapLeaves(
  node: HerderLayoutNode,
  leafIdA: string,
  leafIdB: string
): HerderLayoutNode {
  if (leafIdA === leafIdB) {
    return node
  }
  const leaves = collectLeaves(node)
  const a = leaves.find((l) => l.id === leafIdA)
  const b = leaves.find((l) => l.id === leafIdB)
  if (!a || !b) {
    return node
  }
  const mapNode = (current: HerderLayoutNode): HerderLayoutNode => {
    if (current.kind === 'leaf') {
      if (current.id === leafIdA) {
        return { ...current, tabId: b.tabId }
      }
      if (current.id === leafIdB) {
        return { ...current, tabId: a.tabId }
      }
      return current
    }
    return { ...current, first: mapNode(current.first), second: mapNode(current.second) }
  }
  return mapNode(node)
}

export function dropLeafOnTarget(
  tree: HerderLayoutNode,
  sourceLeafId: string,
  targetLeafId: string,
  zone: DropZone
): HerderLayoutNode {
  if (sourceLeafId === targetLeafId) {
    return tree
  }
  if (zone === 'center') {
    return swapLeaves(tree, sourceLeafId, targetLeafId)
  }
  const source = collectLeaves(tree).find((l) => l.id === sourceLeafId)
  if (!source) {
    return tree
  }
  const withoutSource = removeLeaf(tree, sourceLeafId)
  if (!withoutSource) {
    return tree
  }
  const direction: SplitDirection = zone === 'left' || zone === 'right' ? 'row' : 'col'
  const place: 'before' | 'after' = zone === 'left' || zone === 'top' ? 'before' : 'after'
  return splitLeaf(withoutSource, targetLeafId, direction, source.tabId, place, source.id)
}

export function resizeSplit(
  node: HerderLayoutNode,
  splitId: string,
  ratio: number
): HerderLayoutNode {
  if (node.kind === 'leaf') {
    return node
  }
  if (node.id === splitId) {
    return { ...node, ratio: clampRatio(ratio) }
  }
  const first = resizeSplit(node.first, splitId, ratio)
  const second = resizeSplit(node.second, splitId, ratio)
  if (first === node.first && second === node.second) {
    return node
  }
  return { ...node, first, second }
}

export function equalizeTree(node: HerderLayoutNode): HerderLayoutNode {
  if (node.kind === 'leaf') {
    return node
  }
  return {
    ...node,
    ratio: 0.5,
    first: equalizeTree(node.first),
    second: equalizeTree(node.second)
  }
}
