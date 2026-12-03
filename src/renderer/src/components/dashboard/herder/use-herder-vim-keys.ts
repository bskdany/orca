import { useEffect } from 'react'
import { isEditableElement, type VimDirection } from './herder-pane-navigation'
import type { SplitDirection } from './herder-layout-tree'

export type HerderKeyMode = 'NORMAL' | 'INSERT' | 'PREFIX' | 'RESIZE'

const CODE_TO_DIR: Record<string, VimDirection> = {
  KeyH: 'h',
  KeyJ: 'j',
  KeyK: 'k',
  KeyL: 'l'
}

type UseHerderVimKeysOptions = {
  helpOpen: boolean
  pickerOpen: boolean
  pickerCount: number
  paneCount: number
  prefixActive: boolean
  resizeActive: boolean
  onSetPrefix: (active: boolean) => void
  onSetResize: (active: boolean) => void
  onCloseHelp: () => void
  onOpenHelp: () => void
  onClosePicker: () => void
  onOpenPicker: () => void
  onMovePicker: (delta: number) => void
  onConfirmPicker: () => void
  onMoveFocus: (direction: VimDirection, keepInsert: boolean) => void
  onSwapDirection: (direction: VimDirection) => void
  onResizeDirection: (direction: VimDirection) => void
  onSelectPane: (index: number) => void
  onFocusComposer: () => void
  onExitInsert: () => void
  onToggleZoom: () => void
  onSplit: (direction: SplitDirection) => void
  onEqualize: () => void
  onClosePane: () => void
  onRevealPane: () => void
  onScroll: (mode: 'down' | 'up' | 'top' | 'bottom') => void
  onCloseOverlay: () => void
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

      if (opts.resizeActive) {
        if (event.key === 'Escape' || event.key === 'Enter' || event.key === 'r') {
          event.preventDefault()
          event.stopPropagation()
          opts.onSetResize(false)
          return
        }
        const dir =
          CODE_TO_DIR[event.code] ??
          (event.key === 'ArrowLeft'
            ? 'h'
            : event.key === 'ArrowDown'
              ? 'j'
              : event.key === 'ArrowUp'
                ? 'k'
                : event.key === 'ArrowRight'
                  ? 'l'
                  : undefined)
        if (dir) {
          event.preventDefault()
          event.stopPropagation()
          opts.onResizeDirection(dir)
        }
        return
      }

      if (event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'KeyB') {
        event.preventDefault()
        event.stopPropagation()
        opts.onSetPrefix(!opts.prefixActive)
        return
      }

      if (opts.prefixActive) {
        event.preventDefault()
        event.stopPropagation()
        opts.onSetPrefix(false)
        const dir = CODE_TO_DIR[event.code]
        if (dir) {
          if (event.shiftKey) {
            opts.onSwapDirection(dir)
          } else {
            opts.onMoveFocus(dir, isEditableElement(document.activeElement))
          }
          return
        }
        if (event.key === 'v') {
          opts.onSplit('row')
        } else if (event.key === '-' || event.key === 's') {
          opts.onSplit('col')
        } else if (event.key === 'z') {
          opts.onToggleZoom()
        } else if (event.key === 'x') {
          opts.onClosePane()
        } else if (event.key === 'r') {
          opts.onSetResize(true)
        } else if (event.key === '=') {
          opts.onEqualize()
        } else if (event.key === 'p' || event.key === 'g') {
          opts.onOpenPicker()
        } else if (event.key === '?') {
          opts.onOpenHelp()
        } else if (event.key === 'q') {
          opts.onCloseOverlay()
        } else if (event.key >= '1' && event.key <= '9') {
          const idx = Number(event.key) - 1
          if (idx < opts.paneCount) {
            opts.onSelectPane(idx)
          }
        }
        return
      }

      const codeDir = CODE_TO_DIR[event.code]
      if (codeDir && event.altKey && !event.ctrlKey) {
        event.preventDefault()
        event.stopPropagation()
        if (event.shiftKey) {
          opts.onSwapDirection(codeDir)
        } else {
          opts.onMoveFocus(codeDir, isEditableElement(document.activeElement))
        }
        return
      }
      if (codeDir && event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
        event.preventDefault()
        event.stopPropagation()
        opts.onMoveFocus(codeDir, isEditableElement(document.activeElement))
        return
      }

      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        if (/^Digit[1-9]$/.test(event.code)) {
          const idx = Number(event.code.slice(5)) - 1
          if (idx < opts.paneCount) {
            event.preventDefault()
            event.stopPropagation()
            opts.onSelectPane(idx)
          }
          return
        }
        const altMap: Record<string, () => void> = {
          KeyV: () => opts.onSplit('row'),
          Minus: () => opts.onSplit('col'),
          KeyS: () => opts.onSplit('col'),
          KeyZ: opts.onToggleZoom,
          KeyX: opts.onClosePane,
          KeyP: opts.onOpenPicker,
          Equal: opts.onEqualize,
          KeyR: () => opts.onSetResize(true)
        }
        const altAction = altMap[event.code]
        if (altAction) {
          event.preventDefault()
          event.stopPropagation()
          altAction()
          return
        }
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
        H: () => opts.onSwapDirection('h'),
        J: () => opts.onSwapDirection('j'),
        K: () => opts.onSwapDirection('k'),
        L: () => opts.onSwapDirection('l'),
        i: opts.onFocusComposer,
        Enter: opts.onFocusComposer,
        v: () => opts.onSplit('row'),
        '-': () => opts.onSplit('col'),
        s: () => opts.onSplit('col'),
        a: () => opts.onSplit('row'),
        r: () => opts.onSetResize(true),
        '=': opts.onEqualize,
        z: opts.onToggleZoom,
        p: opts.onOpenPicker,
        '/': opts.onOpenPicker,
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
