import { Columns2, Equal, Rows2, X } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import type { HerderKeyMode } from './use-herder-vim-keys'

export function HerderTopBar({
  activeMode,
  waitingCount,
  workingCount,
  totalCount,
  headerActions,
  onSplitRight,
  onSplitDown,
  onEqualize,
  onClose
}: {
  activeMode: HerderKeyMode
  waitingCount: number
  workingCount: number
  totalCount: number
  headerActions?: React.ReactNode
  onSplitRight: () => void
  onSplitDown: () => void
  onEqualize: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
      <span
        className={cn(
          'rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold',
          activeMode === 'RESIZE' && 'bg-violet-500/25 text-violet-300',
          activeMode === 'PREFIX' && 'bg-emerald-500/25 text-emerald-300',
          activeMode === 'INSERT' && 'bg-amber-500/20 text-amber-300',
          activeMode === 'NORMAL' && 'bg-sky-500/20 text-sky-300'
        )}
      >
        {activeMode}
      </span>
      <span className="font-mono text-[11px] text-amber-300">{waitingCount} waiting</span>
      <span className="font-mono text-[11px] text-emerald-400">{workingCount} working</span>
      <span className="font-mono text-[11px] text-muted-foreground">{totalCount} chats</span>
      <span className="hidden truncate font-mono text-[10px] text-muted-foreground xl:inline">
        Drag headers to split/swap · ⌥+hjkl jump · ⌥⇧+hjkl swap · ⌥v/⌥- split · Ctrl+B prefix · ?
        help
      </span>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon-xs" onClick={onSplitRight} title="Split right (⌥v)">
          <Columns2 className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon-xs" onClick={onSplitDown} title="Split down (⌥-)">
          <Rows2 className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon-xs" onClick={onEqualize} title="Equalize sizes (⌥=)">
          <Equal className="size-3.5" />
        </Button>
        {headerActions}
        <Button variant="ghost" size="icon-xs" onClick={onClose} title="Close (Esc / q)">
          <X className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
