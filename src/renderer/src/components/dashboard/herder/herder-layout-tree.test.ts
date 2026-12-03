import { describe, expect, it } from 'vitest'
import {
  buildDefaultTree,
  collectLeaves,
  dropLeafOnTarget,
  equalizeTree,
  removeLeaf,
  resizeSplit,
  splitLeaf,
  swapLeaves
} from './herder-layout-tree'
import { adjustLeafSize, detectDropZone } from './herder-layout-resize'

describe('herder-layout-tree', () => {
  it('builds a balanced 2x2 tree for 4 chats', () => {
    const tree = buildDefaultTree(['a', 'b', 'c', 'd'])
    expect(tree?.kind).toBe('split')
    expect(collectLeaves(tree).map((l) => l.tabId)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('splits a leaf and collapses cleanly on remove', () => {
    const root = buildDefaultTree(['a'])!
    const firstId = collectLeaves(root)[0].id
    const split = splitLeaf(root, firstId, 'row', 'b', 'after', 'leaf-b')
    expect(split.kind).toBe('split')
    expect(collectLeaves(split).map((l) => l.tabId)).toEqual(['a', 'b'])

    const collapsed = removeLeaf(split, 'leaf-b')
    expect(collapsed?.kind).toBe('leaf')
    expect(collectLeaves(collapsed).map((l) => l.tabId)).toEqual(['a'])
  })

  it('swaps leaves on center drop and splits on edge drop', () => {
    const tree = buildDefaultTree(['a', 'b'])!
    const [leafA, leafB] = collectLeaves(tree)

    const swapped = dropLeafOnTarget(tree, leafA.id, leafB.id, 'center')
    expect(collectLeaves(swapped).map((l) => l.tabId)).toEqual(['b', 'a'])

    const stacked = dropLeafOnTarget(tree, leafA.id, leafB.id, 'bottom')
    expect(stacked.kind).toBe('split')
    if (stacked.kind === 'split') {
      expect(stacked.direction).toBe('col')
      expect(collectLeaves(stacked).map((l) => l.tabId)).toEqual(['b', 'a'])
    }
  })

  it('swaps two leaves directly and resizes/equalizes splits', () => {
    const tree = buildDefaultTree(['a', 'b'])!
    const [leafA, leafB] = collectLeaves(tree)
    const swapped = swapLeaves(tree, leafA.id, leafB.id)
    expect(collectLeaves(swapped).map((l) => l.tabId)).toEqual(['b', 'a'])

    const resized = adjustLeafSize(tree, leafA.id, 'l', 0.1)
    expect(resized.kind === 'split' && resized.ratio).toBeCloseTo(0.6)

    const clamped = tree.kind === 'split' ? resizeSplit(tree, tree.id, 0.99) : tree
    expect(clamped.kind === 'split' && clamped.ratio).toBe(0.85)

    const equalized = equalizeTree(clamped)
    expect(equalized.kind === 'split' && equalized.ratio).toBe(0.5)
  })

  it('detects all 5 drop zones accurately', () => {
    const rect = { left: 100, top: 100, width: 400, height: 400 }
    expect(detectDropZone(120, 300, rect)).toBe('left')
    expect(detectDropZone(480, 300, rect)).toBe('right')
    expect(detectDropZone(300, 120, rect)).toBe('top')
    expect(detectDropZone(300, 480, rect)).toBe('bottom')
    expect(detectDropZone(300, 300, rect)).toBe('center')
  })
})
