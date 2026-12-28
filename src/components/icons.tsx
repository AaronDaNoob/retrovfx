import {
  Aperture,
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Film,
  Keyboard,
  Magnet,
  Minus,
  PanelRight,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  Scissors,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from 'lucide-react'

function wrap(Comp: LucideIcon, opts: { fill?: boolean; strokeWidth?: number } = {}) {
  const { fill = false, strokeWidth = 1.65 } = opts
  return function Icon({ className = 'h-4 w-4' }: { className?: string }) {
    return (
      <Comp
        className={className}
        strokeWidth={strokeWidth}
        fill={fill ? 'currentColor' : 'none'}
        aria-hidden="true"
      />
    )
  }
}

export const IconUndo = wrap(Undo2)
export const IconRedo = wrap(Redo2)
export const IconSplit = wrap(Scissors)
export const IconTrash = wrap(Trash2)
export const IconCopy = wrap(Copy)
export const IconMagnet = wrap(Magnet)
export const IconPlus = wrap(Plus)
export const IconMinus = wrap(Minus)
export const IconClose = wrap(X)
export const IconPlay = wrap(Play, { fill: true, strokeWidth: 1.4 })
export const IconPause = wrap(Pause, { fill: true, strokeWidth: 1.4 })
export const IconStepBack = wrap(SkipBack, { fill: true, strokeWidth: 1.4 })
export const IconStepFwd = wrap(SkipForward, { fill: true, strokeWidth: 1.4 })
export const IconLoop = wrap(Repeat)
export const IconCompare = wrap(Columns2)
export const IconVolume = wrap(Volume2)
export const IconMute = wrap(VolumeX)
export const IconExport = wrap(ArrowUpFromLine)
export const IconImport = wrap(ArrowDownToLine)
export const IconCamera = wrap(Camera)
export const IconPanel = wrap(PanelRight)
export const IconHelp = wrap(Keyboard)
export const IconSearch = wrap(Search)
export const IconChevLeft = wrap(ChevronLeft)
export const IconChevRight = wrap(ChevronRight)
export const IconFilm = wrap(Film)
export const IconLooks = wrap(Aperture)
export const IconFx = wrap(SlidersHorizontal)
export const IconText = wrap(Type)
export const IconSliders = wrap(SlidersHorizontal)
export const IconReset = wrap(RotateCcw)
