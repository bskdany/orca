import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'
import { statusDotClass, statusLabel, type HerderChatEntry } from './HerderPaneCard'

export function HerderPickerOverlay({
  chats,
  query,
  selectedIndex,
  inputRef,
  onQueryChange,
  onSelect,
  onClose
}: {
  chats: readonly HerderChatEntry[]
  query: string
  selectedIndex: number
  inputRef: React.RefObject<HTMLInputElement | null>
  onQueryChange: (value: string) => void
  onSelect: (chat: HerderChatEntry) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[75vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-sky-400 bg-card shadow-2xl"
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="border-b border-border p-2">
          <Input
            ref={inputRef}
            value={query}
            onChange={(ev) => onQueryChange(ev.target.value)}
            placeholder="Pick chat for active pane (Ctrl+j/k or arrows, Enter to select)…"
            className="h-8 text-xs"
          />
        </div>
        <div className="scrollbar-sleek flex flex-1 flex-col gap-1 overflow-y-auto p-1.5">
          {chats.map((chat, i) => (
            <button
              key={chat.tabId}
              type="button"
              onClick={() => onSelect(chat)}
              className={cn(
                'flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs',
                i === selectedIndex
                  ? 'border-sky-400 bg-muted'
                  : 'border-transparent hover:bg-muted/60'
              )}
            >
              <span className={cn('size-2 shrink-0 rounded-full', statusDotClass(chat.bucket))} />
              <span className="min-w-0 flex-1 truncate font-medium">{chat.worktreeName}</span>
              <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                {chat.agent}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                {statusLabel(chat.bucket)}
              </span>
            </button>
          ))}
          {chats.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">No matching chats.</div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function HerderHelpOverlay({ onClose }: { onClose: () => void }): React.JSX.Element {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-sky-400 bg-card p-4 font-mono text-xs leading-7 shadow-2xl"
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="mb-2 text-sm font-semibold text-sky-300">Herder Panes — Vim Keys</div>
        <div>h / j / k / l — Move focus spatially between panes</div>
        <div>Option+h/j/k/l or Ctrl+h/j/k/l — Jump panes even while typing</div>
        <div>1–9 or Option+1–9 — Jump directly to pane N</div>
        <div>i / Enter — Focus active chat composer (INSERT)</div>
        <div>Esc — Leave composer (NORMAL) or close modal</div>
        <div>d / u / G / g — Scroll active pane</div>
        <div>z — Zoom / unzoom active pane</div>
        <div>p or / — Swap chat in active pane</div>
        <div>a / x — Add pane / close pane from grid</div>
        <div>o — Open that chat’s workspace</div>
        <div>q — Close panes overlay</div>
      </div>
    </div>
  )
}
