import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowUpRight,
  Camera,
  CaretLeft,
  CaretRight,
  CirclesThree,
  Copy,
  Export,
  Faders,
  FilmStrip,
  Keyboard,
  Magnet,
  MagnifyingGlass,
  Minus,
  Pause,
  Play,
  Plus,
  Repeat,
  Scissors,
  SidebarSimple,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkle,
  SpeakerHigh,
  SpeakerSlash,
  SplitHorizontal,
  TextT,
  Trash,
  UploadSimple,
  Waveform,
  X,
  type Icon as PhosphorIcon,
  type IconWeight,
} from '@phosphor-icons/react'

function make(Comp: PhosphorIcon, weight: IconWeight = 'regular') {
  return function Icon({ className = 'h-4 w-4' }: { className?: string }) {
    return <Comp className={className} weight={weight} aria-hidden />
  }
}

// Toolbar / history
export const IconUndo = make(ArrowCounterClockwise)
export const IconRedo = make(ArrowClockwise)
export const IconSplit = make(Scissors)
export const IconTrash = make(Trash)
export const IconCopy = make(Copy)
export const IconMagnet = make(Magnet, 'duotone')
export const IconPlus = make(Plus, 'bold')
export const IconMinus = make(Minus, 'bold')
export const IconClose = make(X, 'bold')

// Transport
export const IconPlay = make(Play, 'fill')
export const IconPause = make(Pause, 'fill')
export const IconStepBack = make(SkipBack, 'fill')
export const IconStepFwd = make(SkipForward, 'fill')
export const IconLoop = make(Repeat)
export const IconCompare = make(SplitHorizontal, 'duotone')
export const IconVolume = make(SpeakerHigh, 'duotone')
export const IconMute = make(SpeakerSlash, 'duotone')

// Chrome / actions
export const IconExport = make(Export)
export const IconImport = make(UploadSimple, 'duotone')
export const IconCamera = make(Camera, 'duotone')
export const IconPanel = make(SidebarSimple, 'duotone')
export const IconHelp = make(Keyboard, 'duotone')
export const IconSearch = make(MagnifyingGlass)
export const IconChevLeft = make(CaretLeft, 'bold')
export const IconChevRight = make(CaretRight, 'bold')
export const IconArrowOut = make(ArrowUpRight, 'bold')

// Left studio rail & track headers (duotone hardware weight)
export const IconFilm = make(FilmStrip, 'duotone')
export const IconLooks = make(CirclesThree, 'duotone')
export const IconFx = make(Faders, 'duotone')
export const IconSparkle = make(Sparkle, 'duotone')
export const IconText = make(TextT, 'duotone')
export const IconWave = make(Waveform, 'duotone')
export const IconSliders = make(SlidersHorizontal, 'duotone')
export const IconReset = make(ArrowCounterClockwise, 'bold')
