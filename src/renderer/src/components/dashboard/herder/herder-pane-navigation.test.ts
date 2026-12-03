import { describe, expect, it } from 'vitest'
import {
  findSpatialNeighborPane,
  herderGridColumns,
  sortHerderChats,
  type PaneRect
} from './herder-pane-navigation'

describe('herder-pane-navigation', () => {
  const grid2x2: PaneRect[] = [
    { index: 0, left: 0, top: 0, width: 500, height: 400 },
    { index: 1, left: 506, top: 0, width: 500, height: 400 },
    { index: 2, left: 0, top: 406, width: 500, height: 400 },
    { index: 3, left: 506, top: 406, width: 500, height: 400 }
  ]

  it('moves focus spatially with h/j/k/l across a 2x2 grid', () => {
    expect(findSpatialNeighborPane(grid2x2, 0, 'l')).toBe(1)
    expect(findSpatialNeighborPane(grid2x2, 1, 'j')).toBe(3)
    expect(findSpatialNeighborPane(grid2x2, 3, 'h')).toBe(2)
    expect(findSpatialNeighborPane(grid2x2, 2, 'k')).toBe(0)
    expect(findSpatialNeighborPane(grid2x2, 0, 'h')).toBeNull()
    expect(findSpatialNeighborPane(grid2x2, 0, 'k')).toBeNull()
  })

  it('sorts attention before working before done before idle, newest first', () => {
    const sorted = sortHerderChats([
      { tabId: 'idle', bucket: 'idle', stateChangedAt: 999 },
      { tabId: 'work-old', bucket: 'working', stateChangedAt: 100 },
      { tabId: 'work-new', bucket: 'working', stateChangedAt: 500 },
      { tabId: 'attn', bucket: 'attention', stateChangedAt: 50 },
      { tabId: 'done', bucket: 'done', stateChangedAt: 800 }
    ])
    expect(sorted.map((item) => item.tabId)).toEqual([
      'attn',
      'work-new',
      'work-old',
      'done',
      'idle'
    ])
  })

  it('computes responsive grid columns and respects zoom', () => {
    expect(herderGridColumns(1, false)).toBe(1)
    expect(herderGridColumns(2, false)).toBe(2)
    expect(herderGridColumns(4, false)).toBe(2)
    expect(herderGridColumns(5, false)).toBe(3)
    expect(herderGridColumns(4, true)).toBe(1)
  })
})
