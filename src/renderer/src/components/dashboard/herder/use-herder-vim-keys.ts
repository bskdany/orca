import { useEffect } from 'react'
import { isEditableElement, type VimDirection } from './herder-pane-navigation'

const LAYOUT_STORAGE_KEY = 'orca.herder.panes.v2'

export function loadSavedPaneIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as { paneTabIds?: unknown }
    if (Array.isArray(parsed.paneTabIds)) {
      return parsed.paneTabIds.filter((id): id is string => typeof id === 'string')
    }
  } catch {
    return []
  }
  return []
}

export function savePaneIds(paneTabIds: readonly string[]): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ paneTabIds }))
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

type UseHerderVimKeysOptions = {
  helpOpen: boolean
  pickerOpen: boolean
  pickerCount: number
  paneCount: number
  onCloseHelp: () => void
  onOpenHelp: () => void
  onClosePicker: () => void
  onOpenPicker: () => void
  onMovePicker: (delta: number) => void
  onConfirmPicker: () => void
  onMoveFocus: (direction: VimDirection, keepInsert: boolean) => void
  onSelectPane: (index: number) => void
  onFocusComposer: () => void
  onExitInsert: () => void
  onToggleZoom: () => void
  onAddPane: () => void
  onClosePane: () => void
  onRevealPane: () => void
  onScroll: (mode: 'down' | 'up' | 'top' | 'bottom') => void
  onCloseOverlay: () => void
}

const CODE_TO_DIR: Record<string, VimDirection> = {
  KeyH: 'h',
  KeyJ: 'j',
  KeyK: 'k',
  KeyL: 'l'
}

export function useHerderVimKeys(opts: UseHerderVimKeysOptions): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (opts.helpOpen) {
        if (event.key === 'Escape' || event.key === '?') {
          event.preventDefault()
          event.stopPropagation()
          opts.onCloseHelp()
        }
        return
      }
      if (opts.pickerOpen) {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          opts.onClosePicker()
        } else if (
          event.key === 'ArrowDown' ||
          ((event.ctrlKey || event.altKey) && event.code === 'KeyJ')
        ) {
          event.preventDefault()
          event.stopPropagation()
          opts.onMovePicker(1)
        } else if (
          event.key === 'ArrowUp' ||
          ((event.ctrlKey || event.altKey) && event.code === 'KeyK')
        ) {
          event.preventDefault()
          event.stopPropagation()
          opts.onMovePicker(-1)
        } else if (event.key === 'Enter' && opts.pickerCount > 0) {
          event.preventDefault()
          event.stopPropagation()
          opts.onConfirmPicker()
        }
        return
      }

      const codeDir = CODE_TO_DIR[event.code]
      const isModifierJump =
        Boolean(codeDir) &&
        ((event.ctrlKey && !event.metaKey && !event.altKey) || (event.altKey && !event.ctrlKey))
      if (isModifierJump && codeDir) {
        event.preventDefault()
        event.stopPropagation()
        opts.onMoveFocus(codeDir, isEditableElement(document.activeElement))
        return
      }

      if (event.altKey && !event.ctrlKey && /^Digit[1-9]$/.test(event.code)) {
        const idx = Number(event.code.slice(5)) - 1
        if (idx < opts.paneCount) {
          event.preventDefault()
          event.stopPropagation()
          opts.onSelectPane(idx)
        }
        return
      }

      if (isEditableElement(event.target)) {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
          }
          opts.onExitInsert()
        }
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }

      if (event.key >= '1' && event.key <= '9') {
        const idx = Number(event.key) - 1
        if (idx < opts.paneCount) {
          event.preventDefault()
          opts.onSelectPane(idx)
        }
        return
      }

      const keyMap: Record<string, () => void> = {
        h: () => opts.onMoveFocus('h', false),
        ArrowLeft: () => opts.onMoveFocus('h', false),
        j: () => opts.onMoveFocus('j', false),
        ArrowDown: () => opts.onMoveFocus('j', false),
        k: () => opts.onMoveFocus('k', false),
        ArrowUp: () => opts.onMoveFocus('k', false),
        l: () => opts.onMoveFocus('l', false),
        ArrowRight: () => opts.onMoveFocus('l', false),
        i: opts.onFocusComposer,
        Enter: opts.onFocusComposer,
        z: opts.onToggleZoom,
        p: opts.onOpenPicker,
        '/': opts.onOpenPicker,
        a: opts.onAddPane,
        x: opts.onClosePane,
        o: opts.onRevealPane,
        d: () => opts.onScroll('down'),
        u: () => opts.onScroll('up'),
        G: () => opts.onScroll('bottom'),
        g: () => opts.onScroll('top'),
        '?': opts.onOpenHelp,
        q: opts.onCloseOverlay
      }

      const action = keyMap[event.key]
      if (action) {
        event.preventDefault()
        action()
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [opts])
}
