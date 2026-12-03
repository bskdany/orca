import type { HerderLayoutNode } from './herder-layout-tree'

const LAYOUT_STORAGE_KEY = 'orca.herder.tree.v1'

export function loadSavedTree(): HerderLayoutNode | null {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as { tree?: HerderLayoutNode }
    if (parsed.tree && (parsed.tree.kind === 'leaf' || parsed.tree.kind === 'split')) {
      return parsed.tree
    }
  } catch {
    return null
  }
  return null
}

export function saveTree(tree: HerderLayoutNode): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ tree }))
  } catch {
    void 0
  }
}

export function focusComposerInPane(paneEl: HTMLElement | null): boolean {
  if (!paneEl) {
    return false
  }
  const editable = paneEl.querySelector<HTMLElement>(
    '[contenteditable="true"], textarea:not([disabled]), input[type="text"]:not([disabled])'
  )
  if (!editable) {
    return false
  }
  editable.focus()
  return true
}

export function scrollPaneBody(
  paneEl: HTMLElement | null,
  mode: 'down' | 'up' | 'top' | 'bottom'
): void {
  if (!paneEl) {
    return
  }
  const candidates = Array.from(paneEl.querySelectorAll<HTMLElement>('*')).filter(
    (el) => el.scrollHeight > el.clientHeight + 24 && getComputedStyle(el).overflowY !== 'hidden'
  )
  const scroller = candidates.sort((a, b) => b.clientHeight - a.clientHeight)[0]
  if (!scroller) {
    return
  }
  if (mode === 'top') {
    scroller.scrollTop = 0
  } else if (mode === 'bottom') {
    scroller.scrollTop = scroller.scrollHeight
  } else {
    const step = Math.max(180, scroller.clientHeight * 0.55)
    scroller.scrollTop += mode === 'down' ? step : -step
  }
}
